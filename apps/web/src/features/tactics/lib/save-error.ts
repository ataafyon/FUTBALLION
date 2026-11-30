const GENERIC = "Taktik kaydedilemedi. Tekrar dene.";

/**
 * Taktik kaydı hatasında kullanıcıya gösterilecek mesaj.
 * Veritabanı kural ihlalleri (Postgres check_violation, 23514) açık Türkçe sebep verir:
 * "Maçın başlama saati geldi… kilitli", "Sakat veya cezalı oyuncular…" gibi. Bunlar aynen gösterilir.
 * Diğer hatalarda iç ayrıntı sızmasın diye genel mesaj kalır.
 */
export function tacticSaveErrorMessage(error: unknown): string {
  if (typeof error !== "object" || error === null) return GENERIC;
  const { code, message } = error as { code?: unknown; message?: unknown };
  if (code === "23514" && typeof message === "string" && message.trim()) return message.trim();
  return GENERIC;
}
