import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getAdminClient } from "@/features/auth/lib/membership";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { populateLeague, removeLeague } from "@/features/world/lib/populate";

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

async function addLeague(form: FormData) {
  "use server";
  const client = await getAdminClient();
  if (!client) notFound();
  const worldId = form.get("worldId");
  if (typeof worldId !== "string" || !UUID.test(worldId)) return;

  const { data: leagueId, error } = await client.rpc("add_world_league", { p_world: worldId });
  if (error || typeof leagueId !== "string") throw new Error("Lig eklenemedi.");
  try {
    await populateLeague(worldId, leagueId);
  } catch (cause) {
    await removeLeague(leagueId).catch(() => console.error("Yarım lig silinemedi.", leagueId));
    throw new Error("Lig kulüplerle doldurulamadı.", { cause });
  }
  revalidatePath("/yonetim/dunyalar");
}

type WorldRow = {
  id: string;
  name: string;
  invite_code: string;
  season_number: number;
  leagues: { id: string; tier: number; name: string; active: boolean; clubs: { manager_id: string | null }[] }[];
};

export const metadata = { title: "Dünya ayarları" };

export default async function WorldSettingsPage() {
  if (!(await getAdminClient())) notFound();

  const { data: worlds, error } = await getSupabaseAdminClient().from("worlds")
    .select("id, name, invite_code, season_number, leagues(id, tier, name, active, clubs(manager_id))")
    .order("created_at").returns<WorldRow[]>();

  return (
    <section className="space-y-4">
      <h1 className="font-display text-3xl font-extrabold">Dünya ayarları</h1>
      <p className="text-sm text-brand-silver">
        Eklenen lig en alttaki alt lig olur ve 16 bot kulüple kurulur. Lig sezon arasında açılır; o zamana kadar
        maç oynamaz ve kimse katılamaz. Birden fazla lig açıkken sezon sonunda ilk 3 yükselir, son 3 düşer.
      </p>
      {error ? <p role="alert">Dünyalar yüklenemedi.</p> : worlds.length === 0 ? <p>Henüz dünya yok.</p> : (
        <ul className="space-y-3">
          {worlds.map((world) => (
            <li key={world.id} className="space-y-3 rounded-lg bg-brand-deep p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-bold">{world.name}</h2>
                <p className="text-sm">Sezon {world.season_number} · Davet kodu {world.invite_code}</p>
              </div>
              <ul className="space-y-1">
                {[...world.leagues].sort((a, b) => a.tier - b.tier).map((league) => {
                  const managers = league.clubs.filter(({ manager_id }) => manager_id).length;
                  return (
                    <li key={league.id} className="flex flex-wrap justify-between gap-2 rounded bg-brand-charcoal/40 px-3 py-2">
                      <span className="font-bold">{league.name}</span>
                      <span className="text-sm">
                        {league.clubs.length} kulüp · {managers} menajer ·{" "}
                        {league.active ? "Açık" : "Sezon arasında açılacak"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <form action={addLeague}>
                <input type="hidden" name="worldId" value={world.id} />
                <button className="rounded-lg bg-brand-lime px-3 py-2 font-bold text-brand-charcoal">Alt lig ekle</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
