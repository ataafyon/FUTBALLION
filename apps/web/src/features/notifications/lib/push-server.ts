import "server-only";

// GEL-06 (#309): bildirim döngüsünün gerçek veritabanı (service role) ve web-push göndericisi.
// VAPID anahtarlarının yalnızca ADLARI .env.example'da; değerler yayın ortamında tanımlanır.
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNotification } from "web-push";
import type { PushSender, PushStore, PushUser } from "./push-cycle";
import { notificationFromEvent, type FixtureNotice, type PendingNotice } from "./push-policy";

const HOUR_MS = 60 * 60 * 1000;

type OutboxRow = {
  id: number; user_id: string; type: string; title: string | null; body: string | null; link: string | null;
  priority: "low" | "high" | null; not_before: string; expires_at: string; event: unknown;
};

/** Hazır metinli satır (maç bildirimleri) ya da olay satırı (tetikleyiciler). */
function rowNotification(row: OutboxRow) {
  if (row.event != null) return notificationFromEvent(row.event);
  return row.title && row.body && row.link && row.priority
    ? { title: row.title, body: row.body, link: row.link, priority: row.priority } : null;
}

export function createPushStore(client: SupabaseClient): PushStore {
  return {
    async loadFixtureNotices(now) {
      const { data: fixtures, error } = await client.from("fixtures")
        .select("id, kickoff_at, home_club_id, away_club_id, result")
        .gte("kickoff_at", new Date(now.getTime() - 3 * HOUR_MS).toISOString())
        .lte("kickoff_at", new Date(now.getTime() + 15 * 60_000).toISOString());
      if (error) throw error;
      if (!fixtures.length) return [];
      const clubIds = [...new Set(fixtures.flatMap((f) => [f.home_club_id as string, f.away_club_id as string]))];
      const [clubs, segments] = await Promise.all([
        client.from("clubs").select("id, name, manager_id").in("id", clubIds),
        client.from("fixture_segments").select("fixture_id, segment, published_at, duration_ms").in("fixture_id", fixtures.map((f) => f.id)),
      ]);
      if (clubs.error) throw clubs.error;
      // Eski (devre arası öncesi) şemada segment tablosu farklıysa maç başladı/sonuç bildirimi atlanır.
      const halves = segments.error ? [] : segments.data;
      const club = new Map(clubs.data.map((c) => [c.id as string, c as { name: string; manager_id: string | null }]));
      return fixtures.map((f): FixtureNotice => {
        const first = halves.find((s) => s.fixture_id === f.id && s.segment === 1);
        const second = halves.find((s) => s.fixture_id === f.id && s.segment === 2);
        const result = f.result as { homeGoals: number; awayGoals: number } | null;
        const home = club.get(f.home_club_id as string);
        const away = club.get(f.away_club_id as string);
        return {
          id: f.id as string, kickoffAt: f.kickoff_at as string,
          homeName: home?.name ?? "Ev sahibi", awayName: away?.name ?? "Deplasman",
          homeManager: home?.manager_id ?? null, awayManager: away?.manager_id ?? null,
          ...(first && { firstHalfAt: first.published_at as string }),
          ...(second && result && {
            broadcastEndsAt: new Date(Date.parse(second.published_at as string) + Number(second.duration_ms)).toISOString(),
          }),
          ...(result && { score: { home: result.homeGoals, away: result.awayGoals } }),
        };
      });
    },
    async enqueue(items) {
      if (!items.length) return;
      const { error } = await client.from("notification_outbox").upsert(items.map((item) => ({
        user_id: item.userId, type: item.type, dedupe_key: item.dedupeKey,
        title: item.notification.title, body: item.notification.body, link: item.notification.link,
        priority: item.notification.priority, not_before: item.notBefore, expires_at: item.expiresAt,
      })), { onConflict: "dedupe_key", ignoreDuplicates: true });
      if (error) throw error;
    },
    async claim(now) {
      const { data, error } = await client.rpc("claim_notification_outbox", { cutoff: now.toISOString() });
      if (error) throw error;
      const rows = data as OutboxRow[];
      const claimed: (PendingNotice & { userId: string })[] = [];
      const broken: number[] = [];
      for (const row of rows) {
        const notification = rowNotification(row);
        if (!notification) broken.push(row.id);
        else claimed.push({ id: row.id, userId: row.user_id, type: row.type, notBefore: row.not_before, expiresAt: row.expires_at, notification });
      }
      // Bozuk kayıt gönderilmez, kuyruktan düşer.
      if (broken.length) await client.from("notification_outbox").update({ sent_at: now.toISOString() }).in("id", broken);
      return claimed;
    },
    async loadUsers(userIds) {
      const users = new Map<string, PushUser>();
      if (!userIds.length) return users;
      const [settings, subscriptions] = await Promise.all([
        client.from("notification_settings").select("user_id, disabled_types, quiet_start, quiet_end, window_start, window_sent").in("user_id", userIds),
        client.from("push_subscriptions").select("user_id, endpoint, p256dh, auth").in("user_id", userIds),
      ]);
      if (settings.error) throw settings.error;
      if (subscriptions.error) throw subscriptions.error;
      for (const id of userIds) {
        const row = settings.data.find((s) => s.user_id === id);
        users.set(id, {
          settings: row
            ? { disabledTypes: row.disabled_types as string[], quietStart: row.quiet_start as number, quietEnd: row.quiet_end as number }
            : { disabledTypes: [], quietStart: 23, quietEnd: 8 },
          windowStart: (row?.window_start as string | null) ?? null,
          windowSent: (row?.window_sent as number | undefined) ?? 0,
          subscriptions: subscriptions.data.filter((s) => s.user_id === id)
            .map((s) => ({ endpoint: s.endpoint as string, p256dh: s.p256dh as string, auth: s.auth as string })),
        });
      }
      return users;
    },
    async finish(done, released, now) {
      if (done.length) {
        const { error } = await client.from("notification_outbox").update({ sent_at: now.toISOString() }).in("id", done);
        if (error) throw error;
      }
      if (released.length) {
        const { error } = await client.from("notification_outbox").update({ claimed_at: null }).in("id", released);
        if (error) throw error;
      }
    },
    async recordWindow(userId, windowStart, windowSent) {
      const { error } = await client.from("notification_settings")
        .upsert({ user_id: userId, window_start: windowStart, window_sent: windowSent }, { onConflict: "user_id" });
      if (error) throw error;
    },
    async removeSubscription(endpoint) {
      await client.from("push_subscriptions").delete().eq("endpoint", endpoint);
    },
    async cleanup(now) {
      await client.from("notification_outbox").delete().lt("created_at", new Date(now.getTime() - 7 * 24 * HOUR_MS).toISOString());
    },
  };
}

/** VAPID ayarlı değilse null döner (bildirim kuyrukta bekler). */
export function createWebPushSender(env: NodeJS.ProcessEnv = process.env): PushSender | null {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return null;
  const vapidDetails = { subject, publicKey, privateKey };
  return async (subscription, notification) => {
    try {
      await sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify({ title: notification.title, body: notification.body, link: notification.link }),
        { vapidDetails, TTL: 60 * 60, urgency: notification.priority === "high" ? "high" : "normal" },
      );
      return { gone: false };
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) return { gone: true };
      throw error;
    }
  };
}
