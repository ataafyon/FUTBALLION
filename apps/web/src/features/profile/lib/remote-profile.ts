import type { Database } from "../../../lib/supabase/database.types";

type ProfileRow = Pick<Database["public"]["Tables"]["profiles"]["Row"], "display_name">;

export interface RemoteProfile {
  displayName: string;
}

export interface ProfileAccount {
  id: string;
  email: string | null;
  profile: RemoteProfile | null;
  hasClub: boolean;
}

export function toRemoteProfile(row: ProfileRow): RemoteProfile {
  return { displayName: row.display_name };
}
