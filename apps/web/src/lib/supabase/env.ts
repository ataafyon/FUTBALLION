// Supabase bağlantı bilgileri apps/web/.env.local dosyasından okunur (git'e girmez).
// Örnek: apps/web/.env.example. Bu iki değer gizli değildir; güvenliği veritabanındaki
// RLS kuralları sağlar. Secret key / service_role anahtarı ASLA NEXT_PUBLIC_ ile başlamamalı.

export interface SupabaseEnv {
  url: string;
  publishableKey: string;
}

/** Ayarlar eksikse null döner; arayüz "sunucu bağlantısı hazır değil" gösterebilir. */
export function readSupabaseEnv(source: Record<string, string | undefined>): SupabaseEnv | null {
  const url = source.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = source.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) && !url.startsWith("http://127.0.0.1")) return null;
  if (publishableKey.startsWith("sb_secret_")) {
    throw new Error("Gizli (secret) anahtar tarayıcıya verilemez. Publishable key kullanın.");
  }
  return { url: url.replace(/\/$/, ""), publishableKey };
}

// Next.js, NEXT_PUBLIC_ değişkenlerini derleme sırasında koda yerleştirir; bu yüzden
// process.env'den tek tek okunmaları gerekir.
export const supabaseEnv = readSupabaseEnv({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

export const isSupabaseConfigured = supabaseEnv !== null;
