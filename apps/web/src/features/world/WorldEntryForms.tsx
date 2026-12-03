"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ensureFairplayDevice } from "../auth/lib/fairplay-device";
import { loadClub } from "../team-builder/lib/storage";
import { createWorld, joinWorld, leaveWaitlist, type WorldActionResult } from "./lib/actions";
import { buildJoinPayload } from "./lib/payload";

const inputStyle = "w-full rounded-lg border border-brand-green bg-brand-charcoal px-3 py-2 text-brand-silver";

function Result({ result }: { result: WorldActionResult }) {
  if (result.error) return <p role="alert">{result.error}</p>;
  if (result.message) return <p role="status">{result.message}</p>;
  return null;
}

export function WaitlistCard({ worldId, worldName, seasonText }: { worldId: string; worldName: string; seasonText: string }) {
  const [result, leave, leaving] = useActionState(leaveWaitlist, {});
  return (
    <section className="space-y-2 rounded-xl bg-brand-deep p-5 text-brand-silver">
      <h2 className="font-display text-xl font-bold">{worldName}</h2>
      <p className="font-bold text-brand-lime">Bekleme listesindesin</p>
      <p>{seasonText}</p>
      <p>Ligde boş kulüp varsa sezon başında kayıt sırasına göre katılacaksın.</p>
      <form action={leave}>
        <input type="hidden" name="worldId" value={worldId} />
        <button type="submit" disabled={leaving} className="rounded-lg bg-brand-green px-4 py-2 font-bold text-brand-silver disabled:opacity-60">
          {leaving ? "Listeden çıkılıyor…" : "Bekleme listesinden çık"}
        </button>
      </form>
      <Result result={result} />
    </section>
  );
}

export function WorldEntryForms({ canCreateWorld }: { canCreateWorld: boolean }) {
  const [created, create, creating] = useActionState(createWorld, {});
  const [joined, join, joining] = useActionState(async (_previous: WorldActionResult, form: FormData) => {
    const club = loadClub();
    if (!club) return { error: "Katılmak için önce kulübünü kur." };
    try {
      ensureFairplayDevice();
      return await joinWorld(String(form.get("code") ?? ""), buildJoinPayload(club));
    } catch {
      return { error: "Katılım tamamlanamadı. Kulüp kaydını ve bağlantını kontrol et." };
    }
  }, {});

  return (
    <div className={canCreateWorld ? "grid gap-4 md:grid-cols-2" : "grid gap-4"}>
      {canCreateWorld && (
        <form action={create} className="space-y-3 rounded-xl bg-brand-deep p-5">
          <h2 className="font-display text-xl font-bold">Dünya oluştur</h2>
          <label className="block" htmlFor="world-name">Dünya adı</label>
          <input id="world-name" name="name" className={inputStyle} required minLength={3} maxLength={40} />
          <button type="submit" disabled={creating} className="rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal disabled:opacity-60">
            {creating ? "Oluşturuluyor…" : "Oluştur"}
          </button>
          <Result result={created} />
        </form>
      )}
      <form action={join} className="space-y-3 rounded-xl bg-brand-deep p-5">
        <h2 className="font-display text-xl font-bold">Dünyaya katıl</h2>
        <label className="block" htmlFor="world-code">Davet kodu</label>
        <input id="world-code" name="code" className={inputStyle} required autoCapitalize="characters" spellCheck={false} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={joining} className="rounded-lg bg-brand-green px-4 py-2 font-bold text-brand-silver disabled:opacity-60">
            {joining ? "Katılınıyor…" : "Katıl"}
          </button>
          <Link href="/kulup-kur" className="underline">Kulüp kur</Link>
        </div>
        <Result result={joined} />
      </form>
    </div>
  );
}
