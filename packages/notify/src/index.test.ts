import { describe, expect, it } from "vitest";
import { buildNotification, groupNotifications, scheduleFor } from "./index";
import type { Notification, NotificationEvent } from "./index";

const playerName = "Arın Gökyel";
const reminder = { type: "match-reminder", opponent: "Kuzeyyeli SK", minutes: 15 } as const;
const outbid = { type: "outbid", playerName } as const;

describe("buildNotification", () => {
  const cases: [NotificationEvent, string, string, Notification["priority"], string][] = [
    [reminder, "Maçın yaklaşıyor", "Rakibin Kuzeyyeli SK. Taktiğin 15 dk sonra kilitlenecek.", "high", "/taktik"],
    [
      { type: "match-started", homeTeam: "Gökova SK", awayTeam: "Kuzeyyeli SK", fixtureId: "f 1" },
      "Maç başladı", "Gökova SK – Kuzeyyeli SK canlı yayında.", "high", "/mac/f%201/canli",
    ],
    [
      { type: "match-result", homeTeam: "Gökova SK", awayTeam: "Kuzeyyeli SK", homeGoals: 1, awayGoals: 1, fixtureId: "f1" },
      "Maç sonucu", "Gökova SK 1–1 Kuzeyyeli SK", "low", "/mac/f1",
    ],
    [
      { type: "match-result", homeTeam: "Gökova SK", awayTeam: "Kuzeyyeli SK", homeGoals: 0, awayGoals: 2 },
      "Maç sonucu", "Gökova SK 0–2 Kuzeyyeli SK", "low", "/fikstur",
    ],
    [outbid, "Teklifin geçildi", "Arın Gökyel için daha yüksek bir teklif verildi.", "high", "/transfer"],
    [
      { type: "auction-won", playerName }, "Açık artırmayı kazandın",
      "Arın Gökyel için verdiğin teklif açık artırmayı kazandı.", "high", "/transfer",
    ],
    [
      { type: "auction-lost", playerName }, "Açık artırmayı kaybettin",
      "Arın Gökyel için verdiğin teklif açık artırmayı kazanamadı.", "low", "/transfer",
    ],
    [
      { type: "construction-complete", facilityName: "Stadyum", level: 3 }, "İnşaat bitti",
      "Stadyum artık 3. seviyede.", "low", "/tesisler",
    ],
    [
      { type: "injury", playerName, matches: 2 }, "Oyuncun sakatlandı",
      "Arın Gökyel sakatlığı nedeniyle 2 maç oynayamayacak.", "high", "/kadro",
    ],
    [
      { type: "suspension", playerName, matches: 1 }, "Oyuncun ceza aldı",
      "Arın Gökyel cezası nedeniyle 1 maç oynayamayacak.", "high", "/kadro",
    ],
    [
      { type: "contract-expiring", playerName, days: 3 }, "Sözleşme bitiyor",
      "Arın Gökyel adlı oyuncunun sözleşmesi 3 gün sonra bitiyor.", "low", "/kadro",
    ],
    [
      { type: "contract-expiring", playerName, days: 0 }, "Sözleşme bitiyor",
      "Arın Gökyel adlı oyuncunun sözleşmesi bugün bitiyor.", "low", "/kadro",
    ],
    [{ type: "season-end", outcome: "promoted" }, "Sezon bitti", "Bir üst lige yükseldin.", "high", "/sezon-sonu"],
    [{ type: "season-end", outcome: "relegated" }, "Sezon bitti", "Bir alt lige düştün.", "high", "/sezon-sonu"],
    [{ type: "season-end", outcome: "stayed" }, "Sezon bitti", "Liginde kaldın.", "high", "/sezon-sonu"],
  ];

  it.each(cases)("%j", (event, title, body, priority, link) => {
    expect(buildNotification(event)).toEqual({ title, body, priority, link });
  });
});

describe("groupNotifications", () => {
  it("aynı tipi birleştirir, ayrıntıları ve ilk görünme sırasını korur", () => {
    const first = Object.freeze(buildNotification(outbid));
    const second = buildNotification({ ...outbid, playerName: "Deren Işıkay" });
    const third = buildNotification({ ...outbid, playerName: "Ekin Ayveren" });
    const lost = buildNotification({ type: "auction-lost", playerName });
    const list = Object.freeze([first, lost, second, third]);
    expect(groupNotifications(list)).toEqual([
      { ...first, title: "3 teklifin geçildi", body: [first.body, second.body, third.body].join("\n") },
      lost,
    ]);
  });

  it("boş listeyi ve tek bildirimi korur", () => {
    const single = buildNotification(reminder);
    expect(groupNotifications([])).toEqual([]);
    expect(groupNotifications([single])).toEqual([single]);
  });

  it("başlığı paket tarafından tanınmayan bildirimleri korur", () => {
    const first = { ...buildNotification(reminder), title: "Duyuru" };
    const second = { ...first, body: "Yeni bir duyuru var." };
    expect(groupNotifications([first, second])).toEqual([first, second]);
  });
});

describe("scheduleFor", () => {
  const low = buildNotification({ type: "contract-expiring", playerName, days: 3 });

  it.each([
    ["2026-12-31T20:59:59.999Z", "2026-12-31T20:59:59.999Z"],
    ["2026-12-31T21:00:00.000Z", "2027-01-01T05:00:00.000Z"],
    ["2027-01-01T04:59:59.999Z", "2027-01-01T05:00:00.000Z"],
    ["2027-01-01T05:00:00.000Z", "2027-01-01T05:00:00.000Z"],
  ])("düşük öncelikli bildirim için %s → %s", (input, expected) => {
    const now = new Date(input);
    expect(scheduleFor(low, now).toISOString()).toBe(expected);
    expect(now.toISOString()).toBe(input);
  });

  it("yüksek öncelikli bildirimi sessiz saatlerde de hemen gönderir", () => {
    const now = new Date("2027-01-01T02:00:00Z");
    expect(scheduleFor(buildNotification(outbid), now)).toEqual(now);
  });
});
