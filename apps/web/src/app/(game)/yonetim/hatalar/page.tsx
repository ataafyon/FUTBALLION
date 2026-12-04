import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminClient } from "@/features/auth/lib/membership";

export const metadata = { title: "Hatalar" };

// GEL-13 (#316): son 7 günün en sık 20 istemci hatası (yalnızca yönetici).
const kindLabels: Record<string, string> = {
  error: "Hata",
  unhandledrejection: "Yakalanmamış söz",
  react: "Sayfa çöktü",
  webglcontextlost: "3D bağlam kaybı",
  performance: "Düşük performans",
};
const date = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul",
});

export default async function ClientErrorsPage() {
  const client = await getAdminClient();
  if (!client) notFound();

  const { data: rows, error } = await client.rpc("client_error_summary");

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-3xl font-extrabold">Cihaz hataları</h1>
        <Link href="/yonetim/uyeler" className="rounded-lg bg-brand-deep px-3 py-2 text-brand-lime">Üyelik başvuruları</Link>
      </div>
      <p className="text-sm">Son 7 günün en sık 20 hatası. Raporlar anonimdir ve 30 gün sonra silinir.</p>
      {error ? <p role="alert">Hata özeti yüklenemedi.</p> : !rows || rows.length === 0 ? <p>Son 7 günde rapor yok.</p> : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={`${row.kind}-${row.message}-${row.browser}-${row.os}-${row.renderer}`} className="space-y-1 rounded-lg bg-brand-deep p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded bg-brand-green px-2 py-0.5 text-xs font-bold">{kindLabels[row.kind] ?? row.kind}</span>
                <span className="font-display text-xl font-extrabold tabular-nums text-brand-lime">{row.occurrences}×</span>
              </div>
              <p className="break-words font-mono text-sm">{row.message || "(mesaj yok)"}</p>
              <p className="text-xs">
                {row.browser} · {row.os}{row.renderer ? ` · ${row.renderer}` : ""} · son: <time dateTime={row.last_seen}>{date.format(new Date(row.last_seen))}</time>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
