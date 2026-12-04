import { buildNotification } from "@futballion/notify";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PUSH_SETTINGS, HOURLY_LIMIT, isQuietHour, matchNotifications, notificationFromEvent, planDispatch,
  type FixtureNotice, type PendingNotice,
} from "./push-policy";

// 12:00 Türkiye saati = 09:00 UTC
const NOON = new Date("2026-12-05T09:00:00Z");
const minutes = (n: number) => new Date(NOON.getTime() + n * 60_000).toISOString();

const fixture: FixtureNotice = {
  id: "f1", kickoffAt: minutes(10), homeName: "Gökova SK", awayName: "Kuzeyyeli SK",
  homeManager: "u-home", awayManager: null,
};

describe("matchNotifications", () => {
  it("başlamaya 15 dk kala hatırlatma; bot kulübe bildirim yok", () => {
    const out = matchNotifications([fixture], NOON);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ userId: "u-home", type: "match-reminder", dedupeKey: "match-reminder:f1:u-home" });
    expect(out[0]!.notification.body).toBe("Rakibin Kuzeyyeli SK. Taktiğin 10 dk sonra kilitlenecek.");
    expect(matchNotifications([{ ...fixture, kickoffAt: minutes(20) }], NOON)).toEqual([]);
  });

  it("maç başladı bildirimi canlı yayın linkiyle", () => {
    const [started] = matchNotifications([{ ...fixture, kickoffAt: minutes(-2), firstHalfAt: minutes(-1) }], NOON);
    expect(started).toMatchObject({ type: "match-started", notification: { link: "/mac/f1/canli" } });
  });

  it("sonuç, yayın bitmeden kuyruğa GİRMEZ (spoiler yok)", () => {
    const finished = { ...fixture, kickoffAt: minutes(-30), firstHalfAt: minutes(-30), score: { home: 2, away: 1 } };
    // Sonuç hesaplandı ama ikinci yarı yayını sürüyor.
    expect(matchNotifications([{ ...finished, broadcastEndsAt: minutes(1) }], NOON).map((n) => n.type)).toEqual([]);
    // Yayın bitti bilgisi yok (eski akış) → yine yok.
    expect(matchNotifications([{ ...finished, broadcastEndsAt: undefined }], NOON).map((n) => n.type)).toEqual(["match-started"]);
    const [result] = matchNotifications([{ ...finished, broadcastEndsAt: minutes(-1) }], NOON);
    expect(result).toMatchObject({ type: "match-result", notBefore: minutes(-1) });
    expect(result!.notification.body).toBe("Gökova SK 2–1 Kuzeyyeli SK");
  });

  it("aynı olay iki kez üretilse de anahtarı aynıdır (iki kez sayılmaz)", () => {
    expect(matchNotifications([fixture], NOON)[0]!.dedupeKey).toBe(matchNotifications([fixture], new Date(NOON.getTime() + 60_000))[0]!.dedupeKey);
  });
});

describe("isQuietHour", () => {
  it.each([
    ["2026-12-05T19:59:00Z", false], // 22:59
    ["2026-12-05T20:00:00Z", true], // 23:00
    ["2026-12-05T02:00:00Z", true], // 05:00
    ["2026-12-05T05:00:00Z", false], // 08:00
  ])("%s → %s", (iso, quiet) => {
    expect(isQuietHour(new Date(iso), DEFAULT_PUSH_SETTINGS)).toBe(quiet);
  });

  it("kullanıcı aralığı değiştirebilir; başlangıç = bitiş ise sessizlik yok", () => {
    expect(isQuietHour(NOON, { quietStart: 12, quietEnd: 14 })).toBe(true);
    expect(isQuietHour(NOON, { quietStart: 0, quietEnd: 0 })).toBe(false);
  });
});

describe("planDispatch", () => {
  const item = (id: number, type: "outbid" | "injury" = "outbid", notBefore = minutes(-1)): PendingNotice => ({
    id, type, notBefore, expiresAt: minutes(60),
    notification: type === "outbid" ? buildNotification({ type, playerName: `Oyuncu ${id}` })
      : buildNotification({ type, playerName: `Oyuncu ${id}`, matches: 1 }),
  });

  it("gece sessizliğinde hiçbir şey gönderilmez, kuyrukta bekler", () => {
    const night = new Date("2026-12-05T21:00:00Z"); // 00:00
    const plan = planDispatch([{ ...item(1), expiresAt: "2026-12-06T09:00:00Z" }], 0, DEFAULT_PUSH_SETTINGS, night);
    expect(plan).toEqual({ send: [], sentIds: [], droppedIds: [] });
  });

  it(`saatte en çok ${HOURLY_LIMIT}; fazlası tek özet bildirimde toplanır`, () => {
    const plan = planDispatch([1, 2, 3, 4, 5, 6].map((id) => item(id)), 0, DEFAULT_PUSH_SETTINGS, NOON);
    expect(plan.send).toHaveLength(HOURLY_LIMIT);
    expect(plan.send[3]!.title).toBe("3 teklifin geçildi");
    expect(plan.sentIds).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("bu saat dolduysa bekletir; kalan hak kadar gönderir", () => {
    expect(planDispatch([item(1)], HOURLY_LIMIT, DEFAULT_PUSH_SETTINGS, NOON).send).toEqual([]);
    const plan = planDispatch([item(1), item(2, "injury"), item(3)], HOURLY_LIMIT - 2, DEFAULT_PUSH_SETTINGS, NOON);
    expect(plan.send).toHaveLength(2);
    expect(plan.send[1]).toMatchObject({ title: "2 yeni bildirim", priority: "high" });
  });

  it("kapalı tür ve süresi geçmiş bildirim düşürülür; zamanı gelmemiş beklenir", () => {
    const settings = { ...DEFAULT_PUSH_SETTINGS, disabledTypes: ["injury"] };
    const plan = planDispatch([item(1, "injury"), { ...item(2), expiresAt: minutes(-1) }, item(3, "outbid", minutes(5))], 0, settings, NOON);
    expect(plan).toEqual({ send: [], sentIds: [], droppedIds: [1, 2] });
  });
});

describe("notificationFromEvent (veritabanı tetikleyicisi olayları)", () => {
  it("transfer, inşaat, sakatlık ve ceza olayları notify şablonuyla metne döner", () => {
    expect(notificationFromEvent({ type: "outbid", playerName: "Arın Gökyel" }))
      .toEqual({ title: "Teklifin geçildi", body: "Arın Gökyel için daha yüksek bir teklif verildi.", priority: "high", link: "/transfer" });
    expect(notificationFromEvent({ type: "auction-won", playerName: "Arın Gökyel" })?.title).toBe("Açık artırmayı kazandın");
    expect(notificationFromEvent({ type: "auction-lost", playerName: "Arın Gökyel" })?.title).toBe("Açık artırmayı kaybettin");
    expect(notificationFromEvent({ type: "construction-complete", facilityType: "physioClinic", level: 4 })?.body)
      .toBe("Fizik tedavi kliniği artık 4. seviyede.");
    expect(notificationFromEvent({ type: "injury", playerName: "Arın Gökyel", matches: 3 })?.link).toBe("/kadro");
    expect(notificationFromEvent({ type: "suspension", playerName: "Arın Gökyel", matches: 1 })?.title).toBe("Oyuncun ceza aldı");
  });

  it("bozuk ya da bilinmeyen olay gönderilmez", () => {
    for (const raw of [null, "x", {}, { type: "outbid" }, { type: "injury", playerName: "A B", matches: 0 },
      { type: "construction-complete", facilityType: "__proto__", level: 2 }, { type: "hack", playerName: "x" },
      { type: "outbid", playerName: "x".repeat(200) }]) {
      expect(notificationFromEvent(raw)).toBeNull();
    }
  });
});
