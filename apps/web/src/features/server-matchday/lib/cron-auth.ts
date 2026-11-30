import { createHash, timingSafeEqual } from "node:crypto";

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * Cron isteğinin `Authorization: Bearer <CRON_SECRET>` başlığını SABİT SÜREDE doğrular.
 * `!==` ilk farklı karakterde durur ve yanıt süresinden şifre tahmin edilebilir.
 * Özetler her zaman 32 bayt olduğu için şifrenin uzunluğu da sızmaz.
 */
export function isAuthorizedCronRequest(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || authorization === null) return false;
  return timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`));
}
