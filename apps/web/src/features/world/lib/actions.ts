"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeInviteCode, type buildJoinPayload } from "./payload";
import { populateWorld } from "./populate";

export type WorldActionResult = { error?: string; message?: string };

async function runWorldAction(
  run: (supabase: NonNullable<Awaited<ReturnType<typeof getSupabaseServerClient>>>) => Promise<WorldActionResult>,
): Promise<WorldActionResult> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { error: "Sunucu bağlantısı hazır değil." };
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return { error: "Devam etmek için giriş yapmalısın." };

  const result = await run(supabase);
  if (result.message) revalidatePath("/dunya");
  return result;
}

function rpcError(error: { code: string; message: string }): WorldActionResult {
  return { error: error.code === "P2001" ? error.message : "İşlem tamamlanamadı. Tekrar dene." };
}

async function removeIncompleteWorld(admin: ReturnType<typeof getSupabaseAdminClient>, worldId: string) {
  // Lig silinmeden önce kulüpleri silmek gerekir (clubs.league_id: ON DELETE RESTRICT).
  const { error: clubError } = await admin.from("clubs").delete().eq("world_id", worldId);
  if (clubError) throw clubError;
  const { error: worldError } = await admin.from("worlds").delete().eq("id", worldId);
  if (worldError) throw worldError;
}

export async function createWorld(_previous: WorldActionResult, form: FormData): Promise<WorldActionResult> {
  const name = form.get("name");
  if (typeof name !== "string" || Array.from(name.trim()).length < 3 || Array.from(name.trim()).length > 40) {
    return { error: "Dünya adı 3–40 karakter olmalı." };
  }
  let admin: ReturnType<typeof getSupabaseAdminClient>;
  try {
    admin = getSupabaseAdminClient();
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Sunucu bağlantısı hazır değil." };
  }

  return runWorldAction(async (supabase) => {
    const { data: worldId, error } = await supabase.rpc("create_world", { p_name: name.trim() });
    if (error) return rpcError(error);
    if (typeof worldId !== "string") return { error: "Dünya oluşturulamadı. Tekrar dene." };

    try {
      const { data: leagues, error: leagueError } = await supabase.from("leagues")
        .select("id").eq("world_id", worldId).order("tier").returns<{ id: string }[]>();
      if (leagueError) throw leagueError;
      const seed = Number.parseInt(worldId.slice(0, 8), 16);
      await populateWorld(worldId, leagues.map(({ id }) => id), seed);
    } catch {
      try {
        await removeIncompleteWorld(admin, worldId);
      } catch {
        console.error("Yarım dünya silinemedi.", worldId);
        return { error: "Dünya tamamlanamadı ve silinemedi. Yöneticiye haber ver." };
      }
      return { error: "Dünya doldurulamadı. Tekrar dene." };
    }

    return { message: "Dünya oluşturuldu. Katılmak için davet kodunu kullan." };
  });
}

export async function joinWorld(inviteCode: string, payload: ReturnType<typeof buildJoinPayload>): Promise<WorldActionResult> {
  const code = typeof inviteCode === "string" && normalizeInviteCode(inviteCode);
  if (!code) return { error: "Davet kodu 6 harf veya rakamdan oluşmalı." };
  return runWorldAction(async (supabase) => {
    const { error } = await supabase.rpc("join_world", { ...payload, p_invite_code: code });
    return error ? rpcError(error) : { message: "Kulübünle dünyaya katıldın." };
  });
}
