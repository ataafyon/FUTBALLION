import type { Notification } from "@futballion/notify";
import { describe, expect, it } from "vitest";
import { runPushCycle, type ClaimedNotice, type PushStore, type PushSubscriptionRecord, type PushUser } from "./push-cycle";
import { DEFAULT_PUSH_SETTINGS, type FixtureNotice, type OutboxInsert } from "./push-policy";

const NOON = new Date("2026-12-05T09:00:00Z"); // 12:00 Türkiye
const at = (minutes: number) => new Date(NOON.getTime() + minutes * 60_000);
const iso = (minutes: number) => at(minutes).toISOString();
const phone: PushSubscriptionRecord = { endpoint: "https://push.example/1", p256dh: "k", auth: "a" };

/** Bellekte çalışan sahte veritabanı: tekil anahtar ve sahiplenme kuralları gerçek tabloyla aynı. */
function memoryStore(fixtures: FixtureNotice[], user: Partial<PushUser> = {}) {
  const rows: (OutboxInsert & { id: number; sentAt: string | null; claimed: boolean })[] = [];
  const state: PushUser = { settings: DEFAULT_PUSH_SETTINGS, windowStart: null, windowSent: 0, subscriptions: [phone], ...user };
  const store: PushStore = {
    loadFixtureNotices: async () => fixtures,
    async enqueue(items) {
      for (const item of items) {
        if (!rows.some((row) => row.dedupeKey === item.dedupeKey)) rows.push({ ...item, id: rows.length + 1, sentAt: null, claimed: false });
      }
    },
    async claim(now) {
      const due = rows.filter((row) => !row.sentAt && !row.claimed && Date.parse(row.notBefore) <= now.getTime());
      due.forEach((row) => { row.claimed = true; });
      return due.map((row): ClaimedNotice => ({
        id: row.id, userId: row.userId, type: row.type, notBefore: row.notBefore, expiresAt: row.expiresAt, notification: row.notification,
      }));
    },
    loadUsers: async (ids) => new Map(ids.map((id) => [id, state])),
    async finish(done, released, now) {
      for (const row of rows) {
        if (done.includes(row.id)) row.sentAt = now.toISOString();
        if (released.includes(row.id)) row.claimed = false;
      }
    },
    async recordWindow(_user, windowStart, windowSent) {
      Object.assign(state, { windowStart, windowSent });
    },
    async removeSubscription(endpoint) {
      state.subscriptions = state.subscriptions.filter((s) => s.endpoint !== endpoint);
    },
    cleanup: async () => {},
  };
  return { store, rows, state };
}

function fakeSender(gone = false) {
  const delivered: Notification[] = [];
  return { delivered, send: async (_s: PushSubscriptionRecord, n: Notification) => { delivered.push(n); return { gone }; } };
}

const match: FixtureNotice = {
  id: "f1", kickoffAt: iso(15), homeName: "Gökova SK", awayName: "Kuzeyyeli SK", homeManager: "u1", awayManager: null,
};

describe("runPushCycle (sahte gönderici)", () => {
  it("hatırlatmanın içeriği cihaza gider; cron ikinci kez çalışınca tekrar gitmez", async () => {
    const { store } = memoryStore([match]);
    const sender = fakeSender();
    await runPushCycle(store, sender.send, NOON);
    await runPushCycle(store, sender.send, at(1));
    expect(sender.delivered).toEqual([{
      title: "Maçın yaklaşıyor", body: "Rakibin Kuzeyyeli SK. Taktiğin 15 dk sonra kilitlenecek.", priority: "high", link: "/taktik",
    }]);
  });

  it("sonuç, yayın bitene kadar gönderilmez; bitince gider", async () => {
    const live = { ...match, kickoffAt: iso(-50), firstHalfAt: iso(-50), score: { home: 3, away: 0 }, broadcastEndsAt: iso(5) };
    const { store, rows } = memoryStore([live]);
    const sender = fakeSender();
    await runPushCycle(store, sender.send, NOON);
    expect(rows.some((row) => row.type === "match-result")).toBe(false);
    expect(sender.delivered.map((n) => n.body).join()).not.toContain("3–0");
    await runPushCycle(store, sender.send, at(6));
    expect(sender.delivered.at(-1)).toMatchObject({ title: "Maç sonucu", body: "Gökova SK 3–0 Kuzeyyeli SK", link: "/mac/f1" });
  });

  it("gece sessizliğinde bekler, sabah gönderir", async () => {
    const night = new Date("2026-12-05T21:00:00Z"); // 00:00
    const late = { ...match, kickoffAt: new Date(night.getTime() + 10 * 60_000).toISOString() };
    const { store, rows } = memoryStore([late]);
    const sender = fakeSender();
    await runPushCycle(store, sender.send, night);
    expect(sender.delivered).toEqual([]);
    expect(rows[0]).toMatchObject({ sentAt: null, claimed: false });
  });

  it("geçersiz abonelik silinir; cihazı olmayan kullanıcının kuyruğu boşaltılır", async () => {
    const { store, state, rows } = memoryStore([match]);
    await runPushCycle(store, fakeSender(true).send, NOON);
    expect(state.subscriptions).toEqual([]);
    const { store: empty, rows: emptyRows } = memoryStore([match], { subscriptions: [] });
    await runPushCycle(empty, fakeSender().send, NOON);
    expect(emptyRows[0]!.sentAt).not.toBeNull();
    expect(rows[0]!.sentAt).not.toBeNull();
  });

  it("gönderici ayarlı değilse kuyruğa alır ama göndermez", async () => {
    const { store, rows } = memoryStore([match]);
    expect(await runPushCycle(store, null, NOON)).toEqual({ queued: true, sent: 0 });
    expect(rows).toHaveLength(1);
  });
});
