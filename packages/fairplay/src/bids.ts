import type { Auction, Bid } from "@futballion/transfer";
import { byScore, FAIRPLAY_RULES as rules, money, ratioText, score, type FairplayFlag, type Transfer } from "./rules";

export interface BidHistory {
  auction: Auction;
  /** Oyuncunun piyasa değeri (`marketValue`). Bilinmiyorsa verilmez. */
  marketValue?: number;
  /** Bu dünyadaki tamamlanmış transferler. */
  transfers?: readonly Transfer[];
  /** Satıcıyla aynı cihazı/ağı paylaştığı bilinen kulüpler (`suspiciousAccounts` sonucundan). */
  linkedClubIds?: ReadonlySet<string>;
}

/** Açık artırmada fiyat şişirme kalıplarını işaretler. Teklifi engellemez. */
export function bidGuard(bid: Bid, history: BidHistory): FairplayFlag[] {
  const { auction, marketValue, transfers = [], linkedClubIds } = history;
  const clubIds = [bid.clubId, auction.sellerClubId];
  const flags: FairplayFlag[] = [];

  const highest = auction.bids.reduce<Bid | undefined>(
    (top, current) => (!top || current.amount > top.amount ? current : top), undefined);
  if (highest?.clubId === bid.clubId) {
    flags.push({
      kind: "self-raise",
      score: 25,
      message: `Kulüp zaten en yüksek teklifi verdiği halde kendi teklifini ${money(highest.amount)} → `
        + `${money(bid.amount)} yükseltiyor.`,
      clubIds,
    });
  }

  if (linkedClubIds?.has(bid.clubId)) {
    flags.push({
      kind: "linked-bidder",
      score: 85,
      message: "Teklif veren kulüp, satıcıyla aynı cihazı veya ağı kullanıyor. Fiyat yapay olarak şişiriliyor olabilir.",
      clubIds,
    });
  }

  const partnerTransfers = transfers.filter((transfer) =>
    (transfer.sellerClubId === auction.sellerClubId && transfer.buyerClubId === bid.clubId)
    || (transfer.sellerClubId === bid.clubId && transfer.buyerClubId === auction.sellerClubId));
  if (partnerTransfers.length >= rules.bidPartnerTransfers) {
    flags.push({
      kind: "partner-bidder",
      score: score(25 + partnerTransfers.length * 5),
      message: `Teklif veren kulüp satıcıyla daha önce ${partnerTransfers.length} transfer yaptı.`,
      clubIds,
      transferIds: partnerTransfers.map(({ id }) => id),
    });
  }

  if (marketValue && marketValue > 0 && bid.amount / marketValue >= rules.inflatedBidRatio) {
    const ratio = bid.amount / marketValue;
    flags.push({
      kind: "inflated-bid",
      score: score(40 + (ratio - rules.inflatedBidRatio) * 15),
      message: `Teklif piyasa değerinin ${ratioText(ratio)} katı (${money(bid.amount)}, değer ${money(marketValue)}).`,
      clubIds,
    });
  }

  return byScore(flags);
}
