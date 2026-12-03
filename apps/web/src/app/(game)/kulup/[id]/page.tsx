import { notFound } from "next/navigation";
import { ClubTrophies } from "../../../../features/club/components/ClubTrophies";
import { loadClubTrophies } from "../../../../features/club/lib/load-club-trophies";
import { ClubCrest } from "../../../../features/crest/components/ClubCrest";
import { getSupabaseServerClient } from "../../../../lib/supabase/server";

export const metadata = { title: "Kulüp profili" };

export default async function ClubProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) notFound();

  const supabase = await getSupabaseServerClient();
  if (!supabase) notFound();

  const { data: club, error } = await supabase.from("clubs")
    .select("id, name, crest")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Kulüp bilgisi okunamadı.", { cause: error });
  if (!club) notFound();

  const trophies = await loadClubTrophies(supabase, club.id);
  return (
    <div className="mx-auto max-w-6xl space-y-4 text-brand-silver">
      <header className="flex items-center gap-4 rounded-2xl border border-brand-green bg-brand-deep p-4">
        <ClubCrest crest={club.crest} name={club.name} size={64} />
        <h1 className="font-display text-3xl font-extrabold italic">{club.name}</h1>
      </header>
      <ClubTrophies trophies={trophies} />
    </div>
  );
}
