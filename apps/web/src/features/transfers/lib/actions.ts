"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { getSupabaseServerClient } from "../../../lib/supabase/server";

type TransferCommand =
  | ["place_bid", { p_auction: string; p_amount: number }]
  | ["list_player_for_sale", { p_player: string; p_start_price: number }]
  | ["cancel_listing", { p_auction: string }];

export type TransferFeedback = { error: string } | { message: string } | null;

async function runTransfer(command: TransferCommand, message: string): Promise<TransferFeedback> {
  const client: SupabaseClient | null = await getSupabaseServerClient();
  if (!client) return { error: "Transfer işlemi için oturum açmalısınız." };

  const { error } = await client.rpc(command[0], command[1]);
  if (error) return { error: error.message };
  revalidatePath("/transfer");
  return { message };
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function bidOnListing(_previous: TransferFeedback, form: FormData): Promise<TransferFeedback> {
  const id = form.get("auction");
  const amount = Number(form.get("amount"));
  if (typeof id !== "string" || !uuid.test(id) || !Number.isSafeInteger(amount) || amount < 1) {
    return { error: "Teklif tutarı geçerli bir pozitif tam sayı olmalıdır." };
  }
  return runTransfer(["place_bid", { p_auction: id, p_amount: amount }], "Teklif verildi.");
}

export async function listPlayer(_previous: TransferFeedback, form: FormData): Promise<TransferFeedback> {
  const id = form.get("player");
  const amount = Number(form.get("amount"));
  if (typeof id !== "string" || !uuid.test(id) || !Number.isSafeInteger(amount) || amount < 1) {
    return { error: "Oyuncu veya başlangıç fiyatı geçersiz." };
  }
  return runTransfer(["list_player_for_sale", { p_player: id, p_start_price: amount }], "İlan açıldı.");
}

export async function cancelListing(_previous: TransferFeedback, form: FormData): Promise<TransferFeedback> {
  const id = form.get("auction");
  if (typeof id !== "string" || !uuid.test(id)) return { error: "İlan geçersiz." };
  return runTransfer(["cancel_listing", { p_auction: id }], "İlan kaldırıldı.");
}
