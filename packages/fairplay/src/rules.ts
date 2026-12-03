// Adil oyun denetimi (GAME_DESIGN §0, §11). Bu paket sadece İŞARETLER; ceza vermez.
// Karar yönetici panelinde bir insan tarafından verilir. Eşikler testle ayarlanabilir.

export const FAIRPLAY_RULES = {
  /** Fiyat / piyasa değeri bu oranın üstündeyse: alıcı satıcıya para aktarıyor olabilir. */
  overpricedRatio: 2.5,
  /** Fiyat / piyasa değeri bu oranın altındaysa: satıcı alıcıya oyuncu hediye ediyor olabilir. */
  underpricedRatio: 0.4,
  /** Aynı iki kulüp bu süre içinde en az `repeatedPairCount` transfer yaparsa işaretlenir. */
  repeatedPairDays: 30,
  repeatedPairCount: 3,
  /** Oyuncu bu süre içinde eski kulübüne geri satılırsa işaretlenir. */
  buybackDays: 14,
  /** Bir teklif piyasa değerinin bu katı veya üstündeyse işaretlenir. */
  inflatedBidRatio: 2.5,
  /** Teklif veren ile satıcı arasında en az bu kadar eski transfer varsa işaretlenir. */
  bidPartnerTransfers: 2,
} as const;

export type FairplayFlagKind =
  | "overpriced-sale"
  | "underpriced-sale"
  | "repeated-pair"
  | "quick-buyback"
  | "shared-device"
  | "shared-network"
  | "self-raise"
  | "linked-bidder"
  | "partner-bidder"
  | "inflated-bid";

export interface FairplayFlag {
  kind: FairplayFlagKind;
  /** 1–100: şüphenin gücü. Yüksek puanlılar önce incelenir. */
  score: number;
  /** Yönetici için Türkçe açıklama. */
  message: string;
  clubIds: string[];
  transferIds?: string[];
  accountIds?: string[];
}

/** Tamamlanmış bir transfer (açık artırma sonucu). */
export interface Transfer {
  id: string;
  playerId: string;
  sellerClubId: string;
  buyerClubId: string;
  price: number;
  /** ISO tarih. */
  at: string;
}

export const DAY_MS = 24 * 60 * 60 * 1000;

export function score(value: number): number {
  if (Number.isNaN(value)) return 1;
  return Math.min(100, Math.max(1, Math.round(value)));
}

export function money(amount: number): string {
  return `${Math.round(amount).toLocaleString("tr-TR")} AS`;
}

export function byScore(flags: FairplayFlag[]): FairplayFlag[] {
  return flags.sort((a, b) => b.score - a.score || a.kind.localeCompare(b.kind, "en"));
}

/** Oranı Türkçe ondalıkla, tek basamakla yazar: 4 → "4,0", 2.25 → "2,3". */
export function ratioText(ratio: number): string {
  return ratio.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
