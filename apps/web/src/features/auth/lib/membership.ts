import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const approvalStatuses = ["pending", "approved", "rejected"] as const;
export type ApprovalStatus = (typeof approvalStatuses)[number];

type Schema = Database["public"];
type MembershipDatabase = {
  public: Omit<Schema, "Tables" | "Functions"> & {
    Tables: Omit<Schema["Tables"], "profiles"> & {
      profiles: Omit<Schema["Tables"]["profiles"], "Row"> & {
        Row: Schema["Tables"]["profiles"]["Row"] & {
          username: string;
          approval_status: ApprovalStatus;
          is_admin: boolean;
        };
      };
    };
    Functions: Schema["Functions"] & {
      review_member: { Args: { target: string; decision: "approved" | "rejected" }; Returns: undefined };
    };
  };
};

export function membershipClient(client: SupabaseClient<Database>): SupabaseClient<MembershipDatabase> {
  return client as unknown as SupabaseClient<MembershipDatabase>;
}

export async function getMembership(client: SupabaseClient<Database>, id: string) {
  const { data, error } = await membershipClient(client)
    .from("profiles").select("approval_status, is_admin").eq("id", id).maybeSingle();
  return error ? null : data;
}

export async function getAdminClient() {
  const client = await getSupabaseServerClient();
  if (!client) return null;
  const { data: { user } } = await client.auth.getUser();
  if (!user) return null;
  const profile = await getMembership(client, user.id);
  return profile?.is_admin && profile.approval_status === "approved" ? membershipClient(client) : null;
}
