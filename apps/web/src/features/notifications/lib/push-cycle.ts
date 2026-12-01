// GEL-06 (#309): zamanlayıcının her çalışmasında bildirim döngüsü.
// 1) Fikstürden maç bildirimlerini kuyruğa al (tekil anahtar → iki kez girmez).
// 2) Zamanı gelenleri sahiplen, kullanıcı ayarına göre gönder ya da beklet.
// Veritabanı ve gönderici dışarıdan verilir; testte sahteleri kullanılır.
import type { Notification } from "@futballion/notify";
import { DEFAULT_PUSH_SETTINGS, matchNotifications, planDispatch, type FixtureNotice, type OutboxInsert, type PendingNotice, type PushSettings } from "./push-policy";

export interface PushSubscriptionRecord {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface ClaimedNotice extends PendingNotice {
  userId: string;
}

export interface PushUser {
  settings: PushSettings;
  windowStart: string | null;
  windowSent: number;
  subscriptions: PushSubscriptionRecord[];
}

export interface PushStore {
  loadFixtureNotices(now: Date): Promise<FixtureNotice[]>;
  enqueue(items: OutboxInsert[]): Promise<void>;
  claim(now: Date): Promise<ClaimedNotice[]>;
  loadUsers(userIds: string[]): Promise<Map<string, PushUser>>;
  /** `done`: gönderildi/düşürüldü; `released`: sonra yeniden denenecek. */
  finish(done: number[], released: number[], now: Date): Promise<void>;
  recordWindow(userId: string, windowStart: string, windowSent: number): Promise<void>;
  removeSubscription(endpoint: string): Promise<void>;
  cleanup(now: Date): Promise<void>;
}

/** Bildirimi bir cihaza yollar. Abonelik artık geçersizse (`gone`) kayıt silinir. */
export type PushSender = (subscription: PushSubscriptionRecord, notification: Notification) => Promise<{ gone: boolean }>;

const HOUR_MS = 60 * 60 * 1000;

export async function runPushCycle(store: PushStore, sender: PushSender | null, now: Date) {
  await store.enqueue(matchNotifications(await store.loadFixtureNotices(now), now));
  // Gönderici ayarlı değilse (VAPID anahtarı yok) kuyruk bekler; temizlik eski kayıtları siler.
  if (!sender) {
    await store.cleanup(now);
    return { queued: true, sent: 0 };
  }

  const claimed = await store.claim(now);
  const byUser = new Map<string, ClaimedNotice[]>();
  for (const item of claimed) byUser.set(item.userId, [...(byUser.get(item.userId) ?? []), item]);
  const users = await store.loadUsers([...byUser.keys()]);

  const done: number[] = [];
  const released: number[] = [];
  let sent = 0;
  for (const [userId, items] of byUser) {
    const user = users.get(userId) ?? { settings: DEFAULT_PUSH_SETTINGS, windowStart: null, windowSent: 0, subscriptions: [] };
    // Cihazı yoksa bildirim boşuna bekletilmez.
    if (user.subscriptions.length === 0) {
      done.push(...items.map((item) => item.id));
      continue;
    }
    const windowOpen = user.windowStart !== null && now.getTime() - Date.parse(user.windowStart) < HOUR_MS;
    const windowStart = windowOpen ? user.windowStart! : now.toISOString();
    const sentThisHour = windowOpen ? user.windowSent : 0;
    const plan = planDispatch(items, sentThisHour, user.settings, now);

    for (const notification of plan.send) {
      for (const subscription of user.subscriptions) {
        try {
          if ((await sender(subscription, notification)).gone) await store.removeSubscription(subscription.endpoint);
        } catch {
          // Tek cihazdaki hata diğerlerini durdurmaz.
        }
      }
    }
    if (plan.send.length > 0) await store.recordWindow(userId, windowStart, sentThisHour + plan.send.length);
    sent += plan.send.length;
    const finished = new Set([...plan.sentIds, ...plan.droppedIds]);
    done.push(...finished);
    released.push(...items.filter((item) => !finished.has(item.id)).map((item) => item.id));
  }
  await store.finish(done, released, now);
  await store.cleanup(now);
  return { queued: true, sent };
}
