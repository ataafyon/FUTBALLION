type SeasonOutcome = "promoted" | "relegated" | "stayed";

export type NotificationEvent =
  | { type: "match-reminder"; opponent: string; minutes: number }
  | { type: "match-started"; homeTeam: string; awayTeam: string; fixtureId: string }
  | { type: "match-result"; homeTeam: string; awayTeam: string; homeGoals: number; awayGoals: number; fixtureId?: string }
  | { type: "outbid" | "auction-won" | "auction-lost"; playerName: string }
  | { type: "construction-complete"; facilityName: string; level: number }
  | { type: "injury" | "suspension"; playerName: string; matches: number }
  | { type: "contract-expiring"; playerName: string; days: number }
  | { type: "season-end"; outcome: SeasonOutcome };

export interface Notification {
  title: string;
  body: string;
  priority: "low" | "high";
  link: string;
}

interface NotificationTemplate extends Omit<Notification, "body"> {
  groupSummary: (count: number) => string;
}

const templates = {
  "match-reminder": {
    title: "Maçın yaklaşıyor", priority: "high", link: "/taktik",
    groupSummary: (count) => `${count} maçın yaklaşıyor`,
  },
  "match-started": {
    title: "Maç başladı", priority: "high", link: "/fikstur",
    groupSummary: (count) => `${count} maç başladı`,
  },
  "match-result": {
    title: "Maç sonucu", priority: "low", link: "/fikstur",
    groupSummary: (count) => `${count} maç sonuçlandı`,
  },
  outbid: {
    title: "Teklifin geçildi", priority: "high", link: "/transfer",
    groupSummary: (count) => `${count} teklifin geçildi`,
  },
  "auction-won": {
    title: "Açık artırmayı kazandın", priority: "high", link: "/transfer",
    groupSummary: (count) => `${count} açık artırma kazandın`,
  },
  "auction-lost": {
    title: "Açık artırmayı kaybettin", priority: "low", link: "/transfer",
    groupSummary: (count) => `${count} açık artırma kaybettin`,
  },
  "construction-complete": {
    title: "İnşaat bitti", priority: "low", link: "/tesisler",
    groupSummary: (count) => `${count} inşaat bitti`,
  },
  injury: {
    title: "Oyuncun sakatlandı", priority: "high", link: "/kadro",
    groupSummary: (count) => `${count} oyuncu sakatlığı bildirildi`,
  },
  suspension: {
    title: "Oyuncun ceza aldı", priority: "high", link: "/kadro",
    groupSummary: (count) => `${count} oyuncu cezası bildirildi`,
  },
  "contract-expiring": {
    title: "Sözleşme bitiyor", priority: "low", link: "/kadro",
    groupSummary: (count) => `${count} sözleşme bitiyor`,
  },
  "season-end": {
    title: "Sezon bitti", priority: "high", link: "/sezon-sonu",
    groupSummary: (count) => `${count} sezon sona erdi`,
  },
} satisfies Record<NotificationEvent["type"], NotificationTemplate>;

const seasonMessages: Record<SeasonOutcome, string> = {
  promoted: "Bir üst lige yükseldin.",
  relegated: "Bir alt lige düştün.",
  stayed: "Liginde kaldın.",
};

function notificationBody(event: NotificationEvent): string {
  switch (event.type) {
    case "match-reminder":
      return `Rakibin ${event.opponent}. Taktiğin ${event.minutes} dk sonra kilitlenecek.`;
    case "match-started":
      return `${event.homeTeam} – ${event.awayTeam} canlı yayında.`;
    case "match-result":
      return `${event.homeTeam} ${event.homeGoals}–${event.awayGoals} ${event.awayTeam}`;
    case "outbid":
      return `${event.playerName} için daha yüksek bir teklif verildi.`;
    case "auction-won":
      return `${event.playerName} için verdiğin teklif açık artırmayı kazandı.`;
    case "auction-lost":
      return `${event.playerName} için verdiğin teklif açık artırmayı kazanamadı.`;
    case "construction-complete":
      return `${event.facilityName} artık ${event.level}. seviyede.`;
    case "injury":
      return `${event.playerName} sakatlığı nedeniyle ${event.matches} maç oynayamayacak.`;
    case "suspension":
      return `${event.playerName} cezası nedeniyle ${event.matches} maç oynayamayacak.`;
    case "contract-expiring":
      return event.days === 0
        ? `${event.playerName} adlı oyuncunun sözleşmesi bugün bitiyor.`
        : `${event.playerName} adlı oyuncunun sözleşmesi ${event.days} gün sonra bitiyor.`;
    case "season-end":
      return seasonMessages[event.outcome];
  }
}

/** Maç bildirimleri doğrudan o maçın sayfasını açar. */
function eventLink(event: NotificationEvent): string | undefined {
  const id = (event.type === "match-started" || event.type === "match-result") ? event.fixtureId : undefined;
  if (!id) return undefined;
  return event.type === "match-started" ? `/mac/${encodeURIComponent(id)}/canli` : `/mac/${encodeURIComponent(id)}`;
}

export function buildNotification(event: NotificationEvent): Notification {
  const { title, priority, link } = templates[event.type];
  return { title, body: notificationBody(event), priority, link: eventLink(event) ?? link };
}

// Her olay tipinin başlığı sabittir ve yalnızca o tipe aittir.
const summaries = new Map(Object.values(templates).map(({ title, groupSummary }) => [title, groupSummary]));

/** Tek kullanıcıya ait bir bildirim grubunu, ilk görünme sırasını koruyarak özetler. */
export function groupNotifications(list: readonly Notification[]): Notification[] {
  const groups = new Map<string | number, { first: Notification; details: string[] }>();
  for (const [index, notification] of list.entries()) {
    const key = summaries.has(notification.title) ? notification.title : index;
    const group = groups.get(key);
    if (group) {
      group.details.push(notification.body);
    } else {
      groups.set(key, { first: notification, details: [notification.body] });
    }
  }

  const result: Notification[] = [];
  for (const { first, details } of groups.values()) {
    const summarize = summaries.get(first.title);
    result.push(details.length === 1 || !summarize
      ? first
      : { ...first, title: summarize(details.length), body: details.join("\n") });
  }
  return result;
}

const HOUR_MS = 60 * 60 * 1000;
// Oyun takvimi İstanbul için sabit UTC+3 kullanır.
const ISTANBUL_OFFSET_MS = 3 * HOUR_MS;
const QUIET_END_HOUR = 8;

/** Gönderim zamanını hesaplar ve verilen tarihi değiştirmez. */
export function scheduleFor(notification: Notification, now: Date): Date {
  const local = new Date(now.getTime() + ISTANBUL_OFFSET_MS);
  if (notification.priority === "low" && local.getUTCHours() < QUIET_END_HOUR) {
    local.setUTCHours(QUIET_END_HOUR, 0, 0, 0);
    return new Date(local.getTime() - ISTANBUL_OFFSET_MS);
  }
  return new Date(now.getTime());
}
