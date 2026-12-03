// Logo yükleme kuralları (GAME_DESIGN §1): PNG/JPG/WEBP, en fazla 1 MB, kare kırpılır.
// Şimdilik resim tarayıcıda küçültülüp veri olarak saklanır; sunucuya yükleme #3 (Supabase Storage) ile gelecek.

export const CREST_UPLOAD_MAX_BYTES = 1024 * 1024;
export const CREST_UPLOAD_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const CREST_UPLOAD_SIZE_PX = 256;
const maxMegabytes = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 })
  .format(CREST_UPLOAD_MAX_BYTES / (1024 * 1024));

/** Dosya kurallara uyuyorsa null, uymuyorsa Türkçe hata mesajı döner. */
export function validateCrestFile(file: { type: string; size: number }): string | null {
  if (!(CREST_UPLOAD_TYPES as readonly string[]).includes(file.type)) {
    return "Sadece PNG, JPG veya WEBP yükleyebilirsin.";
  }
  if (file.size > CREST_UPLOAD_MAX_BYTES) {
    return `Dosya en fazla ${maxMegabytes} MB olabilir.`;
  }
  return null;
}

/** Resmin ortasından kare kesip 256×256'ya küçültür (sadece tarayıcıda çalışır). */
export async function cropToSquareDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = CREST_UPLOAD_SIZE_PX;
  canvas.height = CREST_UPLOAD_SIZE_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Resim işlenemedi.");
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    CREST_UPLOAD_SIZE_PX,
    CREST_UPLOAD_SIZE_PX,
  );
  bitmap.close();
  return canvas.toDataURL("image/png");
}
