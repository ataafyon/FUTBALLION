import { ratingFromAttributes } from "@futballion/engine";
import { defaultRoleForPosition, POSITIONS, ROLES, roleLine, type Player } from "@futballion/shared";

export type PlayerRow = {
  id: string;
  first_name: string;
  last_name: string;
  position: string;
  role?: string | null;
  age: number;
  shirt_number: number;
  attributes: Player["attributes"];
};

type BidRow = { club_id: string; amount: number };
export type AuctionRow = {
  id: string;
  player_id: string;
  player: PlayerRow | null;
  seller_club_id: string;
  start_price: number;
  ends_at: string;
  status: "open" | "sold" | "unsold";
  leading: BidRow[];
  own?: { amount: number }[];
};

function toPlayer(row: PlayerRow) {
  const position = POSITIONS.find((value) => value === row.position);
  if (!position) throw new Error("Oyuncunun mevkisi geçersiz.");
  // Pazarda oyuncunun asıl rolü görünür (Stoper, Sol bek…); eski kayıtlarda mevkinin varsayılan rolü.
  const role = ROLES.find((value) => value === row.role && roleLine(value) === position) ?? defaultRoleForPosition(position);
  return {
    id: row.id,
    name: `${row.first_name} ${row.last_name}`,
    position,
    role,
    age: row.age,
    shirtNumber: row.shirt_number,
    rating: ratingFromAttributes(position, row.attributes),
  };
}

export function toMarket(club: { id: string; budget: number }, auctions: AuctionRow[], squad: PlayerRow[], serverNow: number) {
  const open = auctions.filter(({ status }) => status === "open");
  const listed = new Set(open.map(({ player_id }) => player_id));
  const blocked = open.reduce((sum, { leading: [bid] }) => sum + (bid?.club_id === club.id ? bid.amount : 0), 0);

  const listings = auctions.flatMap((row) => row.player ? [{
    id: row.id,
    player: toPlayer(row.player),
    mine: row.seller_club_id === club.id,
    startPrice: row.start_price,
    endsAt: Date.parse(row.ends_at),
    status: row.status,
    highest: row.leading[0]?.amount,
    myBid: row.own?.[0]?.amount,
    ahead: row.leading[0]?.club_id === club.id,
  }] : []);

  return {
    budget: club.budget,
    blocked,
    available: club.budget - blocked,
    serverNow,
    players: squad.filter(({ id }) => !listed.has(id)).map(toPlayer),
    market: listings.filter(({ status, mine }) => status === "open" && !mine),
    own: listings.filter(({ status, mine }) => status === "open" && mine),
    bids: listings.filter(({ status, myBid }) => status === "open" && myBid !== undefined),
    recent: listings.filter(({ status }) => status !== "open"),
  };
}

export type TransferMarket = ReturnType<typeof toMarket>;
export type Listing = TransferMarket["market"][number];

const aslan = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
export function formatAslan(amount: number) {
  return `${aslan.format(amount)} AS`;
}

export function timeRemaining(endsAt: number, now: number) {
  const seconds = Math.ceil((endsAt - now) / 1000);
  if (seconds <= 0) return "Süre doldu";
  return `${Math.floor(seconds / 3600)} sa ${Math.floor(seconds / 60) % 60} dk ${seconds % 60} sn`;
}

export function filterListings(listings: Listing[], filters: {
  position: string; minAge: string; maxAge: string; minPrice: string; maxPrice: string; sort: string;
}) {
  return listings.filter(({ player, highest, startPrice }) => {
    const price = highest ?? startPrice;
    return (!filters.position || player.position === filters.position || player.role === filters.position)
      && (!filters.minAge || player.age >= Number(filters.minAge))
      && (!filters.maxAge || player.age <= Number(filters.maxAge))
      && (!filters.minPrice || price >= Number(filters.minPrice))
      && (!filters.maxPrice || price <= Number(filters.maxPrice));
  }).sort((a, b) => filters.sort === "price"
    ? (a.highest ?? a.startPrice) - (b.highest ?? b.startPrice)
    : a.endsAt - b.endsAt);
}
