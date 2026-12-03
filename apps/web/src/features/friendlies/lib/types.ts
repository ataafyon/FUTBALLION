import type { Crest } from "@futballion/shared";

export type OfferStatus = "pending" | "accepted" | "declined" | "withdrawn" | "expired";

export type FriendlyOffer = {
  id: string;
  fromClub: { id: string; name: string };
  toClub: { id: string; name: string };
  homeClubId: string;
  kickoffAt: string;
  status: OfferStatus;
  fixtureId: string | null;
};

export type FriendlyMatch = {
  id: string;
  kickoffAt: string;
  home: string;
  away: string;
  score: string | null;
  homeCrest?: Crest;
  awayCrest?: Crest;
};

export type FriendlyState = {
  club: { id: string; name: string };
  crests?: Record<string, Crest>;
  opponents: { id: string; name: string }[];
  incoming: FriendlyOffer[];
  outgoing: FriendlyOffer[];
  matches: FriendlyMatch[];
  serverNow: string;
};

export type ActionResult = { ok: true } | { ok: false; error: string };

type OfferRow = {
  id: string; from_club: string; to_club: string; home_club: string; kickoff_at: string;
  status: string; fixture_id: string | null;
};

/** Saati geçmiş bekleyen teklif "süresi doldu" sayılır (sunucu da kabul etmez). */
export function toOffer(row: OfferRow, names: ReadonlyMap<string, string>, nowMs: number): FriendlyOffer {
  const known = ["pending", "accepted", "declined", "withdrawn"].includes(row.status) ? row.status as OfferStatus : "declined";
  const status = known === "pending" && Date.parse(row.kickoff_at) <= nowMs + 5 * 60_000 ? "expired" : known;
  return {
    id: row.id,
    fromClub: { id: row.from_club, name: names.get(row.from_club) ?? "Kulüp" },
    toClub: { id: row.to_club, name: names.get(row.to_club) ?? "Kulüp" },
    homeClubId: row.home_club,
    kickoffAt: row.kickoff_at,
    status,
    fixtureId: row.fixture_id,
  };
}

export const STATUS_LABELS: Record<OfferStatus, string> = {
  pending: "Bekliyor",
  accepted: "Kabul edildi",
  declined: "Reddedildi",
  withdrawn: "Geri çekildi",
  expired: "Süresi doldu",
};

export const kickoffFormat = new Intl.DateTimeFormat("tr-TR", {
  weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul",
});

export function homeName(offer: FriendlyOffer) {
  return offer.homeClubId === offer.fromClub.id ? offer.fromClub.name : offer.toClub.name;
}
