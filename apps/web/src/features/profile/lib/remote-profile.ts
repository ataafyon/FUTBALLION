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

/** Kullanıcı adıyla açılan hesaplara verilen iç adresin sonu (auth/lib/validation.ts usernameToEmail). */
const MEMBER_EMAIL_DOMAIN = "@uye.futballion.invalid";

/** Profilde gösterilecek giriş bilgisi: iç adresli üyede kullanıcı adı, eski hesaplarda e-posta. */
export function accountLogin(email: string | null): { label: string; value: string } {
  if (email && email.toLowerCase().endsWith(MEMBER_EMAIL_DOMAIN)) {
    return { label: "Kullanıcı adı", value: email.slice(0, -MEMBER_EMAIL_DOMAIN.length) };
  }
  return { label: "E-posta", value: email ?? "E-posta adresi yok" };
}

export function toRemoteProfile(row: ProfileRow): RemoteProfile {
  return { displayName: row.display_name };
}
