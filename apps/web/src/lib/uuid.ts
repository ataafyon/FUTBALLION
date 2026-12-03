const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** Değer büyük/küçük harf fark etmeksizin standart biçimli bir UUID ise true döner. */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}
