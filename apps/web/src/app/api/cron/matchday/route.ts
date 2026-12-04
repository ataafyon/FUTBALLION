import { createClient } from "@supabase/supabase-js";
import { completeFacilityUpgrades } from "../../../../features/server-matchday/lib/facilities-cron";
import { isAuthorizedCronRequest } from "../../../../features/server-matchday/lib/cron-auth";
import { runMatchday } from "../../../../features/server-matchday/lib/run";
import { createMatchdayStore } from "../../../../features/server-matchday/lib/supabase-store";
import { createSeasonStore, runSeasonRollover } from "../../../../features/server-matchday/lib/season-cron";
import { runTransferCron } from "../../../../features/server-matchday/lib/transfer-cron";
import { runDueYouthTrainings } from "../../../../features/server-youth/lib/run";
import { runPushCycle } from "../../../../features/notifications/lib/push-cycle";
import { createPushStore, createWebPushSender } from "../../../../features/notifications/lib/push-server";

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request.headers.get("authorization"), process.env.CRON_SECRET)) {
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
    await completeFacilityUpgrades(client);
    // Akademi tamamlama maç gününü durdurmaz; hata kaydedilir, sonraki dakikada yeniden denenir.
    const youth = await runDueYouthTrainings(client, new Date()).catch((error: unknown) => {
      console.error("Akademi yetiştirmeleri tamamlanamadı.", error);
      return 0;
    });
    try {
      const played = await runMatchday(createMatchdayStore(client), new Date());
      // GEL-06 (#309): bildirimler maç gününü asla durdurmaz (ör. migration henüz uygulanmadıysa).
      let notifications = 0;
      try {
        notifications = (await runPushCycle(createPushStore(client), createWebPushSender(), new Date())).sent;
      } catch {
        notifications = -1;
      }
      return Response.json(youth ? { played, youth, notifications } : { played, notifications });
    } finally {
      await runTransferCron(client);
      // Sezon geçişi maç gününü durdurmaz; hata kaydedilir, sonraki dakikada yeniden denenir.
      await runSeasonRollover(createSeasonStore(client), new Date()).catch((error: unknown) => {
        console.error("Sezon geçişi yapılamadı.", error);
      });
    }
  } catch (error) {
    console.error("Maç günü işlemi tamamlanamadı.", error);
    return Response.json({ error: "Maç günü işlemi tamamlanamadı." }, { status: 500 });
  }
}
