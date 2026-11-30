"use server";

import { signIn } from "./actions";

export async function signInWithFairplay(username: string, password: string) {
  const result = await signIn(username, password);
  if (result.destination === "/kulup" || result.destination === "/kulup-kur") {
    const { getSupabaseServerClient } = await import("../../../lib/supabase/server");
    const { recordFairplaySession } = await import("./fairplay-session");
    const supabase = await getSupabaseServerClient();
    const auth = await supabase?.auth.getUser();
    if (auth?.data.user) await recordFairplaySession(auth.data.user.id).catch(() => null);
  }
  return result;
}
