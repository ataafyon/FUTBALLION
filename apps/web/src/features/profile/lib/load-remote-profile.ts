import { getSupabaseServerClient } from "@/lib/supabase/server";
import { toRemoteProfile, type ProfileAccount } from "./remote-profile";

export async function loadRemoteProfile(): Promise<ProfileAccount | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;

  const [profile, club] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
    supabase.from("clubs").select("id").eq("manager_id", user.id).limit(1).maybeSingle(),
  ]);

  return {
    id: user.id,
    email: user.email ?? null,
    profile: profile.data ? toRemoteProfile(profile.data) : null,
    hasClub: club.data !== null,
  };
}
