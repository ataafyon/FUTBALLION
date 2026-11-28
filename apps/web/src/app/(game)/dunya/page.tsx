import Link from "next/link";
import { WorldForms } from "@/features/world/WorldForms";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Dünyalar | FUTBALLION" };

export default async function WorldsPage() {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return <p role="status">Sunucu bağlantısı hazır değil.</p>;
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) {
    return <p>Dünyalara erişmek için <Link href="/giris" className="text-brand-lime underline">giriş yap</Link>.</p>;
  }

  // RLS kurduğumuz ve kulüp yönettiğimiz dünyaları döndürür.
  const { data: worlds, error } = await supabase.from("worlds")
    .select("id, name, invite_code")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6 text-brand-silver">
      <h1 className="font-display text-3xl font-bold">Dünyalarım</h1>
      {error ? <p role="alert">Dünyalar yüklenemedi. Sayfayı yenileyip tekrar dene.</p>
        : worlds?.length ? (
          <ul className="space-y-2">
            {worlds.map((world) => (
              <li key={world.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-brand-deep px-4 py-3">
                <strong>{world.name}</strong>
                <span>Davet kodu <strong className="tracking-widest">{world.invite_code}</strong></span>
              </li>
            ))}
          </ul>
        ) : <p>Henüz bir dünya kurmadın veya bir dünyaya katılmadın.</p>}
      <WorldForms />
    </div>
  );
}
