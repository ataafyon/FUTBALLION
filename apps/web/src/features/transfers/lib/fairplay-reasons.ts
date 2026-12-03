const REASONS: Record<string, string> = {
  "shared-device": "Aynı cihazı kullanan kulüpler",
  "shared-network": "Aynı ağı kullanan kulüpler",
  "linked-bidder": "Bağlantılı kulüpler arasında engellenen transfer",
  "self-raise": "Kendi teklifini yükseltme",
  "partner-bidder": "Daha önce sık transfer yapılan kulübe teklif",
  "inflated-bid": "Piyasa değerinin çok üstünde teklif",
  "underpriced-sale": "Piyasa değerinin çok altında satış",
  "overpriced-sale": "Piyasa değerinin çok üstünde satış",
  "repeated-pair": "Kısa sürede tekrarlanan transferler",
  "quick-buyback": "Oyuncunun kısa sürede eski kulübüne satılması",
};

/** Adil oyun işaretinin Türkçe açıklaması. Bilinmeyen türlerde genel metin döner. */
export function fairplayReason(kind: string): string {
  return Object.hasOwn(REASONS, kind) ? REASONS[kind]! : "Adil oyun işareti";
}
