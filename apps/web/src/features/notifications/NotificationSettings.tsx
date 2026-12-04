"use client";

// GEL-06 (#309): profilde bildirim ayarları — bu cihazda aç/kapa, tür bazında seçim, gece sessizliği.
import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";
import { currentPushState, disablePush, enablePush, type PushState } from "./lib/push-client";
import { DEFAULT_PUSH_SETTINGS, NOTIFICATION_CATEGORIES } from "./lib/push-policy";

const stateText: Record<PushState, string> = {
  unsupported: "Bu tarayıcı bildirimleri desteklemiyor.",
  "needs-home-screen": "iPhone ve iPad’de bildirimler, oyunu Paylaş → Ana Ekrana Ekle ile ekleyip oradan açınca çalışır.",
  denied: "Bildirim izni tarayıcı ayarlarından engellenmiş. Açmak için site ayarlarından izin ver.",
  off: "Bu cihazda bildirimler kapalı.",
  on: "Bu cihazda bildirimler açık.",
};
const hours = Array.from({ length: 24 }, (_, h) => h);
const pad = (h: number) => `${String(h).padStart(2, "0")}:00`;
const control = "min-h-11 rounded-lg px-4 font-bold";

export function NotificationSettings() {
  const [state, setState] = useState<PushState | null>(null);
  const [disabled, setDisabled] = useState<string[]>([...DEFAULT_PUSH_SETTINGS.disabledTypes]);
  const [quietStart, setQuietStart] = useState(DEFAULT_PUSH_SETTINGS.quietStart);
  const [quietEnd, setQuietEnd] = useState(DEFAULT_PUSH_SETTINGS.quietEnd);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void currentPushState().then((next) => { if (active) setState(next); });
    void getSupabaseBrowserClient()?.from("notification_settings")
      .select("disabled_types, quiet_start, quiet_end").maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        setDisabled(data.disabled_types);
        setQuietStart(data.quiet_start);
        setQuietEnd(data.quiet_end);
      });
    return () => { active = false; };
  }, []);

  async function save(next: { disabled?: string[]; quietStart?: number; quietEnd?: number }) {
    const values = { disabled: next.disabled ?? disabled, quietStart: next.quietStart ?? quietStart, quietEnd: next.quietEnd ?? quietEnd };
    setDisabled(values.disabled);
    setQuietStart(values.quietStart);
    setQuietEnd(values.quietEnd);
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const { error } = await client.from("notification_settings").upsert({
      disabled_types: values.disabled, quiet_start: values.quietStart, quiet_end: values.quietEnd,
    });
    setMessage(error ? "Ayar kaydedilemedi. Tekrar dene." : "Kaydedildi.");
  }

  async function toggleDevice() {
    setMessage(null);
    try {
      setState(state === "on" ? await disablePush() : await enablePush());
    } catch {
      setMessage("Bildirim açılamadı. Tekrar dene.");
    }
  }

  return (
    <section aria-labelledby="notification-settings" className="mx-auto mt-6 max-w-xl space-y-4 rounded-2xl border border-brand-green bg-brand-deep/40 p-4 text-brand-silver">
      <h2 id="notification-settings" className="font-display text-2xl font-extrabold">Bildirimler</h2>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">{state ? stateText[state] : "Kontrol ediliyor…"}</p>
        {(state === "on" || state === "off") && (
          <button type="button" onClick={toggleDevice}
            className={`${control} ${state === "on" ? "border border-brand-green" : "bg-brand-lime text-brand-charcoal"}`}>
            {state === "on" ? "Bu cihazda kapat" : "Bu cihazda aç"}
          </button>
        )}
      </div>
      <fieldset className="space-y-2">
        <legend className="font-bold">Hangi bildirimler gelsin?</legend>
        {NOTIFICATION_CATEGORIES.map((category) => {
          const types: readonly string[] = category.types;
          const on = types.every((type) => !disabled.includes(type));
          return (
            <label key={category.id} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-brand-lime" checked={on}
                onChange={(event) => void save({
                  disabled: event.currentTarget.checked
                    ? disabled.filter((type) => !types.includes(type))
                    : [...new Set([...disabled, ...types])],
                })} />
              {category.label}
            </label>
          );
        })}
      </fieldset>
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="mb-2 font-bold">Gece sessizliği (Türkiye saati)</legend>
        <select aria-label="Sessizlik başlangıcı" value={quietStart} onChange={(event) => void save({ quietStart: Number(event.currentTarget.value) })}
          className="min-h-11 rounded-lg border border-brand-green bg-brand-charcoal px-2">
          {hours.map((h) => <option key={h} value={h}>{pad(h)}</option>)}
        </select>
        <span>–</span>
        <select aria-label="Sessizlik bitişi" value={quietEnd} onChange={(event) => void save({ quietEnd: Number(event.currentTarget.value) })}
          className="min-h-11 rounded-lg border border-brand-green bg-brand-charcoal px-2">
          {hours.map((h) => <option key={h} value={h}>{pad(h)}</option>)}
        </select>
        <p className="w-full text-xs">Bu saatlerde bildirim gönderilmez; sabah toplu gelir. Saatte en çok 4 bildirim gelir, fazlası tek bildirimde toplanır.</p>
      </fieldset>
      <p role="status" className="text-sm text-brand-lime">{message}</p>
    </section>
  );
}
