/**
 * Demo sezonun başlayacağı bir sonraki Salı (bugün Salı ise bir hafta sonrası), YYYY-MM-DD.
 * Gün ve tarih ikisi de YEREL saate göre hesaplanır; toISOString() UTC'ye çevirdiği için
 * Türkiye'de gece 00:00–03:00 arasında bir gün geri kayıp Pazartesi verirdi.
 */
export function nextTuesday(now: Date): string {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  date.setDate(date.getDate() + ((9 - date.getDay()) % 7 || 7));
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
