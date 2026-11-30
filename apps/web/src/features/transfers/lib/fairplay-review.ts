"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseServerClient } from "@/lib/supabase/server";

interface FairplayFlag {
  id: string;
  kind: string;
  first_label: string;
  second_label: string;
  price: number | null;
  market_value: number | null;
  approved: boolean | null;
}

type PublicSchema = Database["public"];
type ReviewDatabase = {
  public: Omit<PublicSchema, "Functions"> & {
    Functions: {
      list_fairplay_flags: { Args: Record<never, never>; Returns: FairplayFlag[] };
      review_fairplay_flag: { Args: { p_flag: string; p_approved: boolean }; Returns: undefined };
    };
  };
};

async function reviewClient() {
  const supabase = await getSupabaseServerClient();
  const auth = await supabase?.auth.getUser();
  if (!supabase || auth?.data.user?.app_metadata.role !== "admin") return null;
  return supabase as unknown as SupabaseClient<ReviewDatabase>;
}

export async function loadFairplayReviews() {
  const client = await reviewClient();
  if (!client) return null;
  const { data, error } = await client.rpc("list_fairplay_flags");
  return { flags: data ?? [], error: error ? "İncelemeler yüklenemedi." : undefined };
}

export async function reviewFairplayFlag(_previous: string, form: FormData) {
  const id = form.get("id");
  const decision = form.get("decision");
  if (typeof id !== "string" || !id || (decision !== "approve" && decision !== "reject")) {
    return "İnceleme bilgisi geçersiz.";
  }

  const client = await reviewClient();
  if (!client) return "Bu işlem yalnızca yöneticilere açık.";
  const { error } = await client.rpc("review_fairplay_flag", { p_flag: id, p_approved: decision === "approve" });
  if (error) return "Karar kaydedilemedi. Sayfayı yenileyip tekrar dene.";
  revalidatePath("/dunya");
  return "Karar kaydedildi.";
}
