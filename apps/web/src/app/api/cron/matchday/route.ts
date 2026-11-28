import { createClient } from "@supabase/supabase-js";
import { runMatchday } from "@/features/server-matchday/lib/run";
import { createMatchdayStore } from "@/features/server-matchday/lib/supabase-store";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "Yetkisiz istek." }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    return Response.json({ error: "Maç günü ayarları eksik." }, { status: 500 });
  }

  try {
    const client = createClient(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const played = await runMatchday(createMatchdayStore(client), new Date());
    return Response.json({ played });
  } catch {
    return Response.json({ error: "Maç günü işlemi tamamlanamadı." }, { status: 500 });
  }
}
