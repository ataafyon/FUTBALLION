// Vesikalık foto: ortadan kare kesilip 128×128 JPEG'e küçültülür (sadece tarayıcıda çalışır).
// Küçük boyut, 25 oyuncunun fotoğrafının tarayıcı deposuna sığması içindir.

export const PHOTO_SIZE_PX = 128;

export async function photoToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_SIZE_PX;
  canvas.height = PHOTO_SIZE_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Fotoğraf işlenemedi.");
  // Vesikalıkta yüz genelde üstte: kareyi dikeyde biraz yukarıdan al.
  const sy = Math.max(0, (bitmap.height - side) * 0.3);
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, sy, side, side, 0, 0, PHOTO_SIZE_PX, PHOTO_SIZE_PX);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}
