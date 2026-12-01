"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { recordFairplaySession } from "../../auth/lib/fairplay-session";
import { getMembership } from "../../auth/lib/membership";
import { normalizeInviteCode, type buildJoinPayload } from "./payload";
import { populateWorld } from "./populate";
import { waitlistSeasonText, type WaitlistEntry } from "./waitlist";

type PublicSchema = Database["public"];
type WorldDatabase = {
  public: Omit<PublicSchema, "Functions" | "Tables"> & {
    Functions: PublicSchema["Functions"] & {
      my_world_waitlist: { Args: Record<never, never>; Returns: WaitlistEntry[] };
    };
    Tables: PublicSchema["Tables"] & {
      world_waitlist: {
        Row: { world_id: string; manager_id: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
  };
};

function worldClient(client: SupabaseClient<Database>): SupabaseClient<WorldDatabase> {
  return client as unknown as SupabaseClient<WorldDatabase>;
}

export type WorldActionResult = { error?: string; message?: string };

async function runWorldAction(
  run: (supabase: NonNullable<Awaited<ReturnType<typeof getSupabaseServerClient>>>, managerId: string) => Promise<WorldActionResult>,
): Promise<WorldActionResult> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { error: "Sunucu bağlantısı hazır değil." };
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return { error: "Devam etmek için giriş yapmalısın." };

  const result = await run(supabase, auth.user.id);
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
  return runWorldAction(async (supabase, managerId) => {
    const profile = await getMembership(supabase, managerId);
    if (profile?.is_admin !== true || profile.approval_status !== "approved") {
      return { error: "Dünya kurma yalnızca yöneticilere açık." };
    }

    let admin: ReturnType<typeof getSupabaseAdminClient>;
    try {
      admin = getSupabaseAdminClient();
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Sunucu bağlantısı hazır değil." };
    }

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
  return runWorldAction(async (_supabase, managerId) => {
    const device = await recordFairplaySession(managerId).catch(() => null);
    if (!device) return { error: "Cihaz doğrulanamadı. Çerezlerin açık olduğundan emin ol ve tekrar dene." };
    const { data, error } = await getSupabaseAdminClient().rpc("join_world_fairplay", {
      ...payload, p_invite_code: code, p_manager: managerId, p_device: device,
    });
    if (error) return rpcError(error);
    if (data?.status === "joined") return { message: "Kulübünle dünyaya katıldın." };
    if (data?.status === "waitlisted") return { message: data.message };
    return { error: "Katılım sonucu alınamadı. Tekrar dene." };
  });
}

export async function loadWaitlist(): Promise<{
  entries: (WaitlistEntry & { seasonText: string })[];
  error?: string;
}> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { entries: [], error: "Sunucu bağlantısı hazır değil." };
  const { data, error } = await worldClient(supabase).rpc("my_world_waitlist");
  if (error) return { entries: [], error: "Bekleme listesi yüklenemedi. Sayfayı yenileyip tekrar dene." };
  const now = Date.now();
  return { entries: (data ?? []).map((entry) => ({ ...entry, seasonText: waitlistSeasonText(entry, now) })) };
}

export async function leaveWaitlist(_previous: WorldActionResult, form: FormData): Promise<WorldActionResult> {
  const worldId = form.get("worldId");
  if (typeof worldId !== "string" || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(worldId)) {
    return { error: "Dünya bilgisi geçersiz." };
  }
  return runWorldAction(async (supabase) => {
    const { data, error } = await worldClient(supabase).from("world_waitlist")
      .delete().eq("world_id", worldId).select("world_id");
    if (error) return rpcError(error);
    return { message: data.length ? "Bekleme listesinden çıktın." : "Bu dünya için bekleme kaydın yok." };
  });
}
