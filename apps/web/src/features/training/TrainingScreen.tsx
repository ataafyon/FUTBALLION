"use client";

import { ATTRIBUTE_GROUPS } from "@futballion/shared";
import { SESSION_DURATIONS } from "@futballion/training";
import Link from "next/link";
import * as React from "react";
import { loadTrainingCalendar, saveTrainingCalendar } from "./lib/actions";
import { addDays, calendarMatch, DAYS, localDay, localTime, slotTime, weekStart, type Calendar, type Session } from "./lib/calendar";
import { FOCUSES, INTENSITIES } from "./lib/preview";

const button = "rounded border border-brand-green px-3 py-2";
const field = "block w-full rounded border border-brand-green bg-brand-charcoal p-2 text-brand-silver";
type Editor = { kind: "session"; session?: Session } | { kind: "schedule" };

export function TrainingScreen() {
  const [week, setWeek] = React.useState(() => weekStart(new Date()));
  const [calendar, setCalendar] = React.useState<Calendar | null | undefined>();
  const [editor, setEditor] = React.useState<Editor>();
  const [error, setError] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    loadTrainingCalendar(week).then((data) => {
      if (active) setCalendar(data);
    }).catch(() => {
      if (active) setError("Antrenman takvimi yüklenemedi.");
    });
    return () => { active = false; };
  }, [week]);

  function moveWeek(delta: number) {
    setCalendar(undefined);
    setError("");
    setEditor(undefined);
    setWeek(addDays(week, delta));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    setSaving(true);
    setError("");
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    try {
      const issue = await saveTrainingCalendar(submitter?.getAttribute("value") === "delete" ? "delete" : editor.kind,
        new FormData(event.currentTarget));
      if (issue) {
        setError(issue);
        return;
      }
      setEditor(undefined);
      setCalendar(await loadTrainingCalendar(week));
    } catch {
      setError("İşlem tamamlanamadı.");
    } finally {
      setSaving(false);
    }
  }

  const session = editor?.kind === "session" ? editor.session : undefined;
  const settings = editor?.kind === "schedule" ? calendar?.schedule : session;
  const today = localDay(new Date());
  return (
    <div className="mx-auto max-w-6xl space-y-4 text-brand-silver">
      <h1 className="font-display text-3xl font-extrabold italic">Antrenman</h1>
      {error && <p role="alert">{error}</p>}
      {calendar === undefined && !error && <p role="status">Takvim yükleniyor…</p>}
      {calendar === null && <p>Kulübünü kurduktan sonra antrenman planlayabilirsin. <Link className="underline" href="/kulup-kur">Kulüp kur</Link></p>}
      {calendar && <>
        <div className="flex flex-wrap items-center gap-2">
          <button className={button} type="button" disabled={saving} onClick={() => moveWeek(-7)}>Önceki hafta</button>
          <span>{week.split("-").reverse().join(".")} – {addDays(week, 6).split("-").reverse().join(".")}</span>
          <button className={button} type="button" disabled={saving} onClick={() => moveWeek(7)}>Sonraki hafta</button>
          <button className={`${button} bg-brand-lime text-brand-charcoal`} type="button" disabled={saving} onClick={() => setEditor({ kind: "session" })}>Seans ekle</button>
          <button className={button} type="button" disabled={saving} onClick={() => setEditor({ kind: "schedule" })}>Haftalık şablon</button>
        </div>
        <p className="text-sm">Saatler Türkiye saatiyle gösterilir.</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {DAYS.map((day, index) => {
            const date = addDays(week, index);
            const entries = [
              ...calendar.matches.filter((match) => localDay(Date.parse(match.kickoff_at)) === date).map((match) => ({
                time: Date.parse(match.kickoff_at) - 30 * 60_000,
                id: match.id,
                node: <><strong>{match.name}</strong><br />Isınma {calendarMatch(match.kickoff_at).warmup}<br />Maç {calendarMatch(match.kickoff_at).kickoff}–{calendarMatch(match.kickoff_at).end}</>,
              })),
              ...calendar.sessions.filter((item) => localDay(Date.parse(item.starts_at)) === date).map((item) => ({
                time: Date.parse(item.starts_at),
                id: item.id,
                node: <><strong>Antrenman</strong><br />{localTime(Date.parse(item.starts_at))}–{localTime(Date.parse(item.starts_at) + item.duration * 60_000)}
                  <br />{item.player_ids.length ? `${item.player_ids.length} oyuncu` : "Tüm kadro"}
                  {Date.parse(item.starts_at) > Date.now() + 900_000 && <button className={`${button} mt-1`} type="button" disabled={saving}
                    onClick={() => setEditor({ kind: "session", session: item })}>Düzenle</button>}</>,
              })),
            ].sort((a, b) => a.time - b.time);
            return <section key={date} className="rounded bg-brand-deep p-2">
              <h2 className="font-display font-bold">{day} {date.slice(8)}</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {entries.map(({ id, node }) => <li key={id} className="rounded bg-brand-charcoal p-2">{node}</li>)}
              </ul>
            </section>;
          })}
        </div>
        {editor && <form key={editor.kind + (session?.id ?? "")} onSubmit={save} className="space-y-3 rounded bg-brand-deep p-4">
          <h2 className="font-display text-xl font-bold">{editor.kind === "schedule" ? "Haftalık şablon" : session ? "Seansı düzenle" : "Seans ekle"}</h2>
          <input type="hidden" name="session" value={session?.id ?? ""} />
          {editor.kind === "schedule" ? <fieldset>
            <legend>Günler</legend>
            <div className="flex flex-wrap gap-3">{DAYS.map((day, index) => <label key={day}>
              <input type="checkbox" name="weekdays" value={index + 1} defaultChecked={calendar.schedule.weekdays.includes(index + 1)} /> {day}
            </label>)}</div>
          </fieldset> : <label>Tarih <input className={field} type="date" name="day" required min={today}
            defaultValue={session ? localDay(Date.parse(session.starts_at)) : week > today ? week : today} /></label>}
          <div className="grid gap-2 sm:grid-cols-4">
            <label>Saat <select className={field} name="time" defaultValue={session ? localTime(Date.parse(session.starts_at)) : slotTime(calendar.schedule.start_minute ?? 300)}>
              {Array.from({ length: 96 }, (_, index) => slotTime(index * 15)).map((slot) => <option key={slot}>{slot}</option>)}
            </select></label>
            <label>Süre <select className={field} name="duration" defaultValue={settings?.duration ?? 90}>
              {SESSION_DURATIONS.map((duration) => <option key={duration} value={duration}>{duration} dakika</option>)}
            </select></label>
            <label>Yoğunluk <select className={field} name="intensity" defaultValue={settings?.intensity ?? "medium"}>
              {INTENSITIES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select></label>
            <label>Odak <select className={field} name="focus" defaultValue={settings?.focus ?? "attack"}>
              {FOCUSES.map((focus) => <option key={focus} value={focus}>{ATTRIBUTE_GROUPS[focus].label}</option>)}
            </select></label>
          </div>
          <fieldset>
            <legend>Oyuncular</legend>
            <p className="mb-1 text-sm">Seçim boşsa tüm kadro katılır.</p>
            <div className="grid gap-1 sm:grid-cols-3">
              {calendar.players.map(({ id, first_name, last_name }) => <label key={id}>
                <input type="checkbox" name="players" value={id} defaultChecked={settings?.player_ids.includes(id)} /> {first_name} {last_name}
              </label>)}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <button className={`${button} bg-brand-lime text-brand-charcoal`} type="submit" disabled={saving}>Kaydet</button>
            {session && <button className={button} type="submit" value="delete" formNoValidate disabled={saving}>Sil</button>}
            <button className={button} type="button" disabled={saving} onClick={() => setEditor(undefined)}>Vazgeç</button>
          </div>
        </form>}
      </>}
    </div>
  );
}
