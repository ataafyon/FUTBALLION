import { getSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { getSupabaseServerClient } from "../../../../../lib/supabase/server";
import { startSecondHalf } from "../../../../../features/server-matchday/lib/run";
import { createMatchdayStore } from "../../../../../features/server-matchday/lib/supabase-store";
import { isUuid } from "../../../../../lib/uuid";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return new Response(null, { status: 404 });
  try {
    const member = await getSupabaseServerClient();
    const fixture = await member?.from("member_fixtures").select("id").eq("id", id).maybeSingle();
    if (!fixture?.data) return new Response(null, { status: 404 });
    return Response.json(await startSecondHalf(createMatchdayStore(getSupabaseAdminClient()), id, new Date()));
  } catch {
    return Response.json({ error: "İkinci yarı işlemi tamamlanamadı." }, { status: 500 });
  }
}
