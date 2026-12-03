"use client";

import { ATTRIBUTE_GROUPS, type AttributeGroup } from "@futballion/shared";
import { SESSION_DURATIONS, type TrainingIntensity } from "@futballion/training";
import Link from "next/link";
import * as React from "react";
import { DrillArt, FOCUS_ICONS } from "./DrillArt";
import { loadTrainingCalendar, saveTrainingCalendar } from "./lib/actions";
import {
  addDays, calendarMatch, DAYS, localDay, localTime, SHORT_DAYS, slotTime, weekStart, type Calendar, type Session,
} from "./lib/calendar";
import { focusAttributes, groupOf, groupPlayerIds, GROUPS, planSentence, type GroupId } from "./lib/plan-ui";
import { FOCUSES, INTENSITIES } from "./lib/preview";

const panel = "rounded-2xl border border-white/10 bg-black/55 shadow-xl ring-1 ring-brand-green/40 backdrop-blur-sm";
const ghost = "rounded-lg border border-white/15 px-3 py-2 text-sm font-semibold hover:border-brand-lime disabled:opacity-50";
/** Seans başlangıcına bu kadar kala değiştirilemez (sunucu kuralı). */
const LOCK_MS = 15 * 60_000;
const MATCH_ICON = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13 3 2-1 4h-4l-1-4 3-2Z";
const REST_ICON = "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z";

type Form = {
  focus: AttributeGroup; duration: number; intensity: TrainingIntensity;
  group: GroupId; custom: string[]; time: string; weekdays: number[];
};

/** Yeni seansın saati: şablon saati; bugün için o saat geçtiyse 30 dk sonraki ilk çeyrek saat. */
function defaultTime(startMinute: number, date?: string) {
  const now = Date.now();
  if (!date || date !== localDay(now)) return slotTime(startMinute);
  const [hour, minute] = localTime(now).split(":").map(Number);
  const earliest = Math.ceil((hour! * 60 + minute! + 30) / 15) * 15;
  return slotTime(startMinute >= earliest ? startMinute : Math.min(earliest, 23 * 60 + 45));
}

function PanelTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 border-b border-white/10 bg-gradient-to-r from-brand-green/40 to-transparent px-4 py-3 font-display text-xl font-extrabold italic text-white">
      <span aria-hidden className="h-5 w-1.5 -skew-x-12 rounded-sm bg-brand-lime" />
      {children}
    </h2>
  );
}

function Segmented<T extends string | number>({ legend, name, value, options, disabled, onChange }: {
  legend: string; name: string; value: T; disabled: boolean;
  options: readonly { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-2 font-display font-bold text-white">{legend}</legend>
      <div className="grid overflow-hidden rounded-xl border border-white/15" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer border-l border-white/10 first:border-l-0 has-[:checked]:bg-brand-lime has-[:checked]:text-brand-charcoal has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-lime">
            <input type="radio" name={name} value={option.value} checked={value === option.value}
              onChange={() => onChange(option.value)} className="sr-only" />
            <span className="block py-2.5 text-center font-display font-bold">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function TrainingScreen() {
  const [week, setWeek] = React.useState(() => weekStart(new Date()));
  const [calendar, setCalendar] = React.useState<Calendar | null | undefined>();
  const [day, setDay] = React.useState(() => localDay(new Date()));
  const [mode, setMode] = React.useState<"day" | "schedule">("day");
  const [selected, setSelected] = React.useState<string>("new");
  const [form, setForm] = React.useState<Form>();
  const [error, setError] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  React.useEffect(() => {
    let active = true;
    loadTrainingCalendar(week).then((data) => {
      if (active) setCalendar(data);
    }).catch(() => {
      if (active) setError("Antrenman takvimi yüklenemedi.");
    });
    return () => { active = false; };
  }, [week]);

  const sessionsOn = React.useCallback((date: string) => calendar?.sessions
    .filter((item) => localDay(Date.parse(item.starts_at)) === date)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at)) ?? [], [calendar]);

  const formFor = React.useCallback((data: Calendar, session: Session | undefined, schedule: boolean, date?: string): Form => {
    const source = schedule || !session ? data.schedule : session;
    const ids = source.player_ids;
    const group = groupOf(data.players, ids);
    return {
      focus: source.focus, duration: source.duration, intensity: source.intensity,
      group, custom: group === "custom" ? ids : [],
      time: session ? localTime(Date.parse(session.starts_at)) : defaultTime(data.schedule.start_minute ?? 300, date),
      weekdays: data.schedule.weekdays,
    };
  }, []);

  function pick(date: string, data = calendar, sessionId?: string) {
    if (!data) return;
    const sessions = data.sessions.filter((item) => localDay(Date.parse(item.starts_at)) === date)
      .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    const session = sessions.find(({ id }) => id === sessionId) ?? sessions[0];
    setDay(date);
    setMode("day");
    setSelected(session?.id ?? "new");
    setForm(formFor(data, session, false, date));
    setError("");
  }

  // Takvim gelince seçili gün haftanın içindeyse onu, değilse pazartesiyi aç.
  React.useEffect(() => {
    if (!calendar) return;
    const inWeek = day >= week && day <= addDays(week, 6);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- takvim yüklenince seçili gün ve form hazırlanır
    pick(inWeek ? day : week, calendar, selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnızca yeni takvimde çalışır
  }, [calendar]);

  function moveWeek(delta: number) {
    setCalendar(undefined);
    setError("");
    setWeek(addDays(week, delta));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || saving) return;
    setSaving(true);
    setError("");
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const kind = submitter?.getAttribute("value") === "delete" ? "delete" : mode === "schedule" ? "schedule" : "session";
    try {
      const issue = await saveTrainingCalendar(kind, new FormData(event.currentTarget));
      if (issue) {
        setError(issue);
        return;
      }
      if (kind === "delete") setSelected("new");
      setCalendar(await loadTrainingCalendar(week));
    } catch {
      setError("İşlem tamamlanamadı.");
    } finally {
      setSaving(false);
    }
  }

  const today = localDay(now);
  if (calendar === null) {
    return <p className="text-brand-silver">Kulübünü kurduktan sonra antrenman planlayabilirsin. <Link className="underline" href="/kulup-kur">Kulüp kur</Link></p>;
  }

  const index = Math.max(0, Math.min(6, Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${week}T00:00:00Z`)) / 86_400_000)));
  const sessions = sessionsOn(day);
  const session = sessions.find(({ id }) => id === selected);
  const matches = calendar?.matches.filter((match) => localDay(Date.parse(match.kickoff_at)) === day) ?? [];
  const locked = mode === "day" && (session ? Date.parse(session.starts_at) <= now + LOCK_MS : day < today);
  const players = form && calendar ? groupPlayerIds(calendar.players, form.group, form.custom) : [];
  const sentence = form && planSentence(DAYS[index]!, form.group, form.duration, form.intensity, form.focus, players.length);
  const update = (patch: Partial<Form>) => setForm((current) => current && { ...current, ...patch });

  return (
    <div className="mx-auto max-w-6xl space-y-4 text-brand-silver">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-3 font-display text-3xl font-extrabold italic text-white sm:text-4xl">
          <span aria-hidden className="h-8 w-2 -skew-x-12 rounded-sm bg-brand-lime" />
          Antrenman
        </h1>
        <div className="flex items-center gap-2">
          <button type="button" className={ghost} disabled={saving} onClick={() => moveWeek(-7)} aria-label="Önceki hafta">‹</button>
          <span className="font-display font-bold tabular-nums">{week.split("-").reverse().slice(0, 2).join(".")} – {addDays(week, 6).split("-").reverse().slice(0, 2).join(".")}</span>
          <button type="button" className={ghost} disabled={saving} onClick={() => moveWeek(7)} aria-label="Sonraki hafta">›</button>
          {calendar && <button type="button" disabled={saving}
            className={`${ghost} ${mode === "schedule" ? "border-brand-lime text-brand-lime" : ""}`}
            onClick={() => { setMode("schedule"); setForm(formFor(calendar, undefined, true)); setError(""); }}>
            Haftalık şablon
          </button>}
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-950/40 px-3 py-2">{error}</p>}
      {calendar === undefined && !error && <p role="status">Takvim yükleniyor…</p>}

      {calendar && form && <>
        <nav aria-label="Haftanın günleri" className={`${panel} grid grid-cols-7 overflow-hidden`}>
          {SHORT_DAYS.map((short, position) => {
            const date = addDays(week, position);
            const hasMatch = calendar.matches.some((match) => localDay(Date.parse(match.kickoff_at)) === date);
            const first = sessionsOn(date)[0];
            const label = hasMatch ? "Maç" : first ? ATTRIBUTE_GROUPS[first.focus].label : "Dinlenme";
            const active = mode === "day" && date === day;
            return (
              <button key={date} type="button" onClick={() => pick(date)} aria-current={active ? "date" : undefined}
                aria-label={`${DAYS[position]} ${Number(date.slice(8))}: ${label}`}
                className={`relative border-l border-white/10 px-1 py-2 first:border-l-0 sm:py-3 ${active ? "bg-brand-green/40 text-white" : "hover:bg-white/5"}`}>
                <span className="block font-display text-base font-extrabold italic sm:text-2xl">{short}</span>
                <span aria-hidden className={`mx-auto mt-1 block size-4 sm:hidden ${hasMatch ? "text-brand-lime" : first ? "" : "opacity-40"}`}>
                  <svg viewBox="0 0 24 24" className="size-full" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d={hasMatch ? MATCH_ICON : first ? FOCUS_ICONS[first.focus] : REST_ICON} />
                  </svg>
                </span>
                <span className={`hidden truncate text-sm sm:block ${hasMatch ? "font-bold text-brand-lime" : ""}`}>{label}</span>
                {date === today && <span aria-hidden className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-brand-lime" />}
                {active && <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-brand-lime" />}
              </button>
            );
          })}
        </nav>

        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <section className={`${panel} overflow-hidden`} aria-labelledby="gun-basligi">
            <PanelTitle><span id="gun-basligi">{mode === "schedule" ? "Haftalık şablon" : `${DAYS[index]} antrenmanı`}</span></PanelTitle>
            <div className="relative sm:aspect-[16/9]">
              <div className="hidden size-full sm:block"><DrillArt focus={form.focus} /></div>
              <p className="px-4 pt-3 text-sm sm:absolute sm:inset-x-0 sm:bottom-0 sm:bg-gradient-to-t sm:from-black/85 sm:to-transparent sm:pb-3 sm:pt-8">
                <span className="font-display text-lg font-bold italic text-white">{ATTRIBUTE_GROUPS[form.focus].label} çalışması</span>
                <span className="block">{focusAttributes(form.focus)}</span>
              </p>
            </div>
            {mode === "day" && <ul className="space-y-2 p-4" aria-label="Günün programı">
              {matches.map((match) => {
                const time = calendarMatch(match.kickoff_at);
                return <li key={match.id} className="flex flex-wrap items-center justify-between gap-1 rounded-xl border border-brand-lime/40 bg-brand-lime/10 px-3 py-2">
                  <span className="font-semibold text-white">{match.name}</span>
                  <span className="text-sm tabular-nums">Isınma {time.warmup} · Maç {time.kickoff}–{time.end}</span>
                </li>;
              })}
              {sessions.map((item) => {
                const start = Date.parse(item.starts_at);
                const group = GROUPS.find(({ id }) => id === groupOf(calendar.players, item.player_ids))!;
                return <li key={item.id}>
                  <button type="button" onClick={() => pick(day, calendar, item.id)} aria-pressed={item.id === selected}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left ${item.id === selected ? "border-brand-lime bg-white/10" : "border-white/10 hover:border-white/30"}`}>
                    <span className="font-semibold text-white">{ATTRIBUTE_GROUPS[item.focus].label} · {group.id === "custom" ? `${item.player_ids.length} oyuncu` : group.label}</span>
                    <span className="text-sm tabular-nums">{localTime(start)}–{localTime(start + item.duration * 60_000)}</span>
                  </button>
                </li>;
              })}
              {day >= today && <li>
                <button type="button" onClick={() => { setSelected("new"); setForm(formFor(calendar, undefined, false, day)); }}
                  aria-pressed={selected === "new"}
                  className={`w-full rounded-xl border border-dashed px-3 py-2 font-semibold ${selected === "new" ? "border-brand-lime text-brand-lime" : "border-white/20 hover:border-white/40"}`}>
                  + Yeni seans
                </button>
              </li>}
              {!sessions.length && !matches.length && day < today && <li className="text-sm">Bu gün antrenman yapılmadı.</li>}
            </ul>}
          </section>

          <form key={`${mode}-${day}-${selected}`} onSubmit={save} className={`${panel} flex flex-col overflow-hidden`} aria-labelledby="seans-basligi">
            <PanelTitle><span id="seans-basligi">{mode === "schedule" ? "Şablon ayarları" : session ? "Seans ayarları" : "Yeni seans"}</span></PanelTitle>
            <div className="flex flex-1 flex-col gap-5 p-4">
              <input type="hidden" name="session" value={mode === "day" ? session?.id ?? "" : ""} />
              <input type="hidden" name="day" value={day} />
              {players.map((id) => <input key={id} type="hidden" name="players" value={id} />)}
              {locked && <p className="text-sm">Bu seans başladı ya da başlamak üzere; değiştirilemez.</p>}

              <fieldset disabled={locked}>
                <legend className="mb-2 font-display font-bold text-white">Çalışma türü</legend>
                <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                  {FOCUSES.map((focus) => (
                    <label key={focus} className="relative flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-white/15 px-0.5 py-2.5 sm:py-3 text-center hover:border-white/40 has-[:checked]:border-brand-lime has-[:checked]:bg-brand-lime/10 has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-lime">
                      <input type="radio" name="focus" value={focus} checked={form.focus === focus}
                        onChange={() => update({ focus })} className="peer sr-only" />
                      <svg viewBox="0 0 24 24" aria-hidden className="size-6 sm:size-8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d={FOCUS_ICONS[focus]} />
                      </svg>
                      <span className="font-display text-[11px] font-bold sm:text-sm">{ATTRIBUTE_GROUPS[focus].label}</span>
                      <span aria-hidden className="absolute right-1.5 top-1.5 hidden size-4 rounded-full bg-brand-lime text-center text-[10px] leading-4 text-brand-charcoal peer-checked:block">✓</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                <label className="block">
                  <span className="mb-2 block font-display font-bold text-white">Oyuncu grubu</span>
                  <select disabled={locked} value={form.group} onChange={(event) => update({ group: event.target.value as GroupId })}
                    className="w-full rounded-xl border border-white/15 bg-brand-charcoal px-3 py-2.5 text-white">
                    {GROUPS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-2 block font-display font-bold text-white">Saat</span>
                  <select name="time" disabled={locked} value={form.time} onChange={(event) => update({ time: event.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-brand-charcoal px-3 py-2.5 tabular-nums text-white">
                    {Array.from({ length: 96 }, (_, slot) => slotTime(slot * 15)).map((slot) => <option key={slot}>{slot}</option>)}
                  </select>
                </label>
              </div>

              {form.group === "custom" && <fieldset disabled={locked} className="max-h-48 overflow-y-auto rounded-xl border border-white/10 p-3">
                <legend className="px-1 text-sm">Oyuncular</legend>
                <div className="grid gap-1 sm:grid-cols-2">
                  {calendar.players.map(({ id, first_name, last_name }) => <label key={id} className="flex items-center gap-2">
                    <input type="checkbox" checked={form.custom.includes(id)} className="accent-[var(--color-brand-lime)]"
                      onChange={(event) => update({ custom: event.target.checked ? [...form.custom, id] : form.custom.filter((value) => value !== id) })} />
                    {first_name} {last_name}
                  </label>)}
                </div>
              </fieldset>}

              <Segmented legend="Süre" name="duration" value={form.duration} disabled={locked}
                options={SESSION_DURATIONS.map((value) => ({ value: value as number, label: `${value} dk` }))}
                onChange={(duration) => update({ duration })} />
              <Segmented legend="Yoğunluk" name="intensity" value={form.intensity} disabled={locked}
                options={INTENSITIES.map(({ id, label }) => ({ value: id, label }))}
                onChange={(intensity) => update({ intensity })} />

              {mode === "schedule" && <fieldset>
                <legend className="mb-2 font-display font-bold text-white">Günler</legend>
                <div className="grid grid-cols-7 gap-1">
                  {SHORT_DAYS.map((short, position) => (
                    <label key={short} className="cursor-pointer rounded-lg border border-white/15 py-2 text-center font-display font-bold has-[:checked]:border-brand-lime has-[:checked]:bg-brand-lime has-[:checked]:text-brand-charcoal">
                      <input type="checkbox" name="weekdays" value={position + 1} checked={form.weekdays.includes(position + 1)} className="sr-only"
                        onChange={(event) => update({ weekdays: event.target.checked
                          ? [...form.weekdays, position + 1] : form.weekdays.filter((value) => value !== position + 1) })} />
                      {short}
                    </label>
                  ))}
                </div>
              </fieldset>}

              {sentence && !locked && <p className="border-t border-white/10 pt-4 text-center text-lg">
                {mode === "schedule" ? "Seçili günlerde" : <><strong className="text-brand-lime">{sentence.day}</strong> günü</>} {sentence.who}{" "}
                <strong className="text-brand-lime">{sentence.duration}</strong> yoğunlukta{" "}
                <strong className="text-brand-lime">{sentence.focus}</strong> çalışması yapacak.
              </p>}

              {!locked && <div className="mt-auto flex flex-wrap gap-2">
                <button disabled={saving || (form.group === "custom" && !form.custom.length)}
                  className="flex-1 -skew-x-6 rounded-xl bg-brand-lime px-6 py-3 font-display text-lg font-extrabold italic text-brand-charcoal shadow-[0_0_24px_-6px_var(--color-brand-lime)] hover:brightness-110 disabled:opacity-60">
                  {mode === "schedule" ? "Şablonu kaydet" : "Antrenmanı kaydet"}
                </button>
                {mode === "day" && session && <button type="submit" value="delete" formNoValidate disabled={saving} className={ghost}>Sil</button>}
              </div>}
            </div>
          </form>
        </div>
        <p className="text-xs">Saatler Türkiye saatiyle gösterilir.</p>
      </>}
    </div>
  );
}
