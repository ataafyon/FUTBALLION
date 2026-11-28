"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeInviteCode, type buildJoinPayload } from "./payload";

export type WorldActionResult = { error?: string; message?: string };

async function runWorldAction(
  rpc: "create_world" | "join_world",
  args: { p_name: string } | (ReturnType<typeof buildJoinPayload> & { p_invite_code: string }),
  message: string,
): Promise<WorldActionResult> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { error: "Sunucu bağlantısı hazır değil." };
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return { error: "Devam etmek için giriş yapmalısın." };

  const { error } = await supabase.rpc(rpc, args);
  if (error) {
    return { error: error.code === "P2001" ? error.message : "İşlem tamamlanamadı. Tekrar dene." };
  }
  revalidatePath("/dunya");
  return { message };
}

export async function createWorld(_previous: WorldActionResult, form: FormData): Promise<WorldActionResult> {
  const name = form.get("name");
  if (typeof name !== "string" || Array.from(name.trim()).length < 3 || Array.from(name.trim()).length > 40) {
    return { error: "Dünya adı 3–40 karakter olmalı." };
  }
  return runWorldAction("create_world", { p_name: name.trim() }, "Dünya oluşturuldu. Katılmak için davet kodunu kullan.");
}

export async function joinWorld(inviteCode: string, payload: ReturnType<typeof buildJoinPayload>): Promise<WorldActionResult> {
  const code = typeof inviteCode === "string" && normalizeInviteCode(inviteCode);
  if (!code) return { error: "Davet kodu 6 harf veya rakamdan oluşmalı." };
  return runWorldAction("join_world", { ...payload, p_invite_code: code }, "Kulübünle dünyaya katıldın.");
}
