/** Veri tarayıcıdan ya da sunucudan gelene kadar boş sayfa yerine gösterilen durum yazısı. */
export function LoadingStatus({ label }: { label: string }) {
  return <p role="status" className="text-brand-silver">{label} yükleniyor…</p>;
}
