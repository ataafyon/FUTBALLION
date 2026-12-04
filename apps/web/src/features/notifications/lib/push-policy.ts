// GEL-06 (#309): tarayıcı bildirimi kuralları (saf, testli).
// - Maç bildirimlerini fikstürden üretir; sonuç, yayın bitmeden ASLA kuyruğa girmez (spoiler yok).
// - Gece sessizliği (varsayılan 23:00–08:00, Türkiye saati) ve saatte en çok 4 bildirim.
import { buildNotification, groupNotifications, type Notification, type NotificationEvent } from "@futballion/notify";
import { FACILITY_LABELS, type FacilityType } from "@futballion/shared";

export type NotificationType = NotificationEvent["type"];

/** Profilde aç/kapa yapılan bildirim grupları. */
export const NOTIFICATION_CATEGORIES = [
  { id: "match", label: "Maç hatırlatma, başlama ve sonuç", types: ["match-reminder", "match-started", "match-result"] },
  { id: "transfer", label: "Transfer ve açık artırma", types: ["outbid", "auction-won", "auction-lost"] },
  { id: "facility", label: "İnşaat bitti", types: ["construction-complete"] },
  { id: "squad", label: "Sakatlık, ceza ve sözleşme", types: ["injury", "suspension", "contract-expiring"] },
  { id: "season", label: "Sezon sonu", types: ["season-end"] },
] as const satisfies readonly { id: string; label: string; types: readonly NotificationType[] }[];

export interface PushSettings {
  disabledTypes: readonly string[];
  /** Sessizliğin başladığı saat (0–23, Türkiye saati). */
  quietStart: number;
  /** Sessizliğin bittiği saat (0–23, Türkiye saati). Başlangıçla aynıysa sessizlik yok. */
  quietEnd: number;
}

export const DEFAULT_PUSH_SETTINGS: PushSettings = { disabledTypes: [], quietStart: 23, quietEnd: 8 };
export const HOURLY_LIMIT = 4;
export const REMINDER_MINUTES = 15;
const HOUR_MS = 60 * 60 * 1000;
// Oyun takvimi Türkiye için sabit UTC+3 kullanır (yaz saati yok).
const ISTANBUL_OFFSET_MS = 3 * HOUR_MS;

export function istanbulHour(now: Date): number {
  return new Date(now.getTime() + ISTANBUL_OFFSET_MS).getUTCHours();
}

/** Şu an kullanıcının gece sessizliğinde mi? Gece yarısını aşan aralık (23→8) desteklenir. */
export function isQuietHour(now: Date, settings: Pick<PushSettings, "quietStart" | "quietEnd">): boolean {
  const { quietStart: start, quietEnd: end } = settings;
  if (start === end) return false;
  const hour = istanbulHour(now);
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

// --- Maç bildirimleri ---

export interface FixtureNotice {
  id: string;
  kickoffAt: string;
  homeName: string;
  awayName: string;
  homeManager: string | null;
  awayManager: string | null;
  /** İlk yarı yayını başladıysa zamanı. */
  firstHalfAt?: string;
  /** İkinci yarı yayınının bittiği an (yayınlanma + süre). Maç bitmediyse yok. */
  broadcastEndsAt?: string;
  score?: { home: number; away: number };
}

export interface OutboxInsert {
  userId: string;
  type: NotificationType;
  dedupeKey: string;
  notBefore: string;
  expiresAt: string;
  notification: Notification;
}

/**
 * Zamanı gelen maç bildirimlerini üretir. Aynı olay için `dedupeKey` aynıdır;
 * veritabanındaki tekil anahtar sayesinde cron iki kez çalışsa da bildirim bir kez kuyruğa girer.
 */
export function matchNotifications(fixtures: readonly FixtureNotice[], now: Date): OutboxInsert[] {
  const at = now.getTime();
  const out: OutboxInsert[] = [];
  for (const fixture of fixtures) {
    const kickoff = Date.parse(fixture.kickoffAt);
    const sides = [
      { userId: fixture.homeManager, opponent: fixture.awayName },
      { userId: fixture.awayManager, opponent: fixture.homeName },
    ];
    for (const { userId, opponent } of sides) {
      if (!userId) continue; // Bot kulübe bildirim yok.
      const push = (type: NotificationType, event: NotificationEvent, notBefore: number, expiresAt: number) =>
        out.push({
          userId, type, dedupeKey: `${type}:${fixture.id}:${userId}`,
          notBefore: new Date(notBefore).toISOString(), expiresAt: new Date(expiresAt).toISOString(),
          notification: buildNotification(event),
        });

      const minutesLeft = Math.ceil((kickoff - at) / 60_000);
      if (!fixture.firstHalfAt && minutesLeft > 0 && minutesLeft <= REMINDER_MINUTES) {
        push("match-reminder", { type: "match-reminder", opponent, minutes: minutesLeft }, at, kickoff);
      }
      if (fixture.firstHalfAt && !fixture.broadcastEndsAt && Date.parse(fixture.firstHalfAt) <= at) {
        push("match-started", { type: "match-started", homeTeam: fixture.homeName, awayTeam: fixture.awayName, fixtureId: fixture.id },
          at, Date.parse(fixture.firstHalfAt) + HOUR_MS);
      }
      // Spoiler yok: sonuç yalnızca yayın bittikten SONRA kuyruğa girer.
      const ends = fixture.broadcastEndsAt ? Date.parse(fixture.broadcastEndsAt) : Number.NaN;
      if (fixture.score && Number.isFinite(ends) && ends <= at) {
        push("match-result", {
          type: "match-result", homeTeam: fixture.homeName, awayTeam: fixture.awayName,
          homeGoals: fixture.score.home, awayGoals: fixture.score.away, fixtureId: fixture.id,
        }, ends, ends + 24 * HOUR_MS);
      }
    }
  }
  return out;
}

// --- Gönderim planı ---

export interface PendingNotice {
  id: number;
  type: string;
  notBefore: string;
  expiresAt: string;
  notification: Notification;
}

export interface DispatchPlan {
  /** Cihaza gidecek bildirimler (en çok `HOURLY_LIMIT - sentThisHour` tane). */
  send: Notification[];
  /** Gönderildi ya da gruba katıldı → kuyruktan düşer. */
  sentIds: number[];
  /** Kapalı tür veya süresi geçti → gönderilmeden kuyruktan düşer. */
  droppedIds: number[];
}

/**
 * Tek kullanıcının bekleyen bildirimleri için plan. Sessiz saatte ya da saatlik sınır dolduysa bekletir;
 * sınırı aşan fazlalık `groupSummary` ile tek bildirimde toplanır.
 */
export function planDispatch(pending: readonly PendingNotice[], sentThisHour: number, settings: PushSettings, now: Date): DispatchPlan {
  const at = now.getTime();
  const plan: DispatchPlan = { send: [], sentIds: [], droppedIds: [] };
  const ready: PendingNotice[] = [];
  for (const item of [...pending].sort((a, b) => Date.parse(a.notBefore) - Date.parse(b.notBefore) || a.id - b.id)) {
    if (settings.disabledTypes.includes(item.type) || Date.parse(item.expiresAt) <= at) plan.droppedIds.push(item.id);
    else if (Date.parse(item.notBefore) <= at) ready.push(item);
  }
  const budget = HOURLY_LIMIT - sentThisHour;
  if (ready.length === 0 || budget <= 0 || isQuietHour(now, settings)) return plan;

  const single = ready.length <= budget ? ready : ready.slice(0, budget - 1);
  const rest = ready.slice(single.length);
  plan.send.push(...single.map((item) => item.notification));
  if (rest.length > 0) {
    const grouped = groupNotifications(rest.map((item) => item.notification));
    plan.send.push(grouped.length === 1 ? grouped[0]! : {
      title: `${rest.length} yeni bildirim`,
      body: grouped.map((n) => n.title).join("\n"),
      priority: rest.some((item) => item.notification.priority === "high") ? "high" : "low",
      link: "/",
    });
  }
  plan.sentIds.push(...ready.map((item) => item.id));
  return plan;
}

// --- Veritabanı tetikleyicilerinden gelen olaylar ---

const text = (value: unknown, max = 60) => typeof value === "string" && value.length > 0 && value.length <= max ? value : null;
const count = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 99 ? value : null;

/**
 * Kuyruktaki olay kaydını (veritabanı tetikleyicisi yazar) bildirim metnine çevirir.
 * Metin tek kaynaktan, `@futballion/notify` şablonlarından gelir. Bozuk/bilinmeyen kayıt → null (gönderilmez).
 */
export function notificationFromEvent(raw: unknown): Notification | null {
  if (!raw || typeof raw !== "object") return null;
  const event = raw as Record<string, unknown>;
  const playerName = text(event.playerName);
  switch (event.type) {
    case "outbid":
    case "auction-won":
    case "auction-lost":
      return playerName ? buildNotification({ type: event.type, playerName }) : null;
    case "injury":
    case "suspension": {
      const matches = count(event.matches);
      return playerName && matches ? buildNotification({ type: event.type, playerName, matches }) : null;
    }
    case "construction-complete": {
      const facility = typeof event.facilityType === "string" && Object.hasOwn(FACILITY_LABELS, event.facilityType)
        ? FACILITY_LABELS[event.facilityType as FacilityType] : null;
      const level = count(event.level);
      return facility && level ? buildNotification({ type: event.type, facilityName: facility, level }) : null;
    }
    default:
      return null;
  }
}
