import type { MatchEventType } from "@futballion/shared";

interface EventContext {
  team: string;
  player: string;
}

type Template = (context: EventContext) => string;

export const EVENT_TEMPLATES = {
  goal: [
    ({ player }) => `GOOOL! ${player} ağları sarsıyor!`,
    ({ player, team }) => `${player} topu ağlara gönderdi! ${team} tribünü ayakta!`,
    ({ player }) => `Top çizgiyi geçti! Golü atan ${player}!`,
    ({ player }) => `Ve gol! ${player} adını skor tabelasına yazdırdı.`,
    ({ player }) => `Ağlar havalandı! ${player} gol sevincini yaşıyor.`,
    ({ player, team }) => `${team} golü buldu! Gol ${player} imzalı.`,
  ],
  chance: [
    ({ team }) => `${team} gole çok yaklaştı!`,
    ({ team }) => `${team} fırsatı değerlendiremedi.`,
    ({ team }) => `${team} tehlikeli geldi, gol çıkmadı.`,
    ({ team }) => `${team} adına önemli fırsat! Top ağlarla buluşmadı.`,
    ({ team }) => `${team} gol aradı, skor değişmedi.`,
    ({ team }) => `${team} tribünleri heyecanlandı ama bu atak golsüz bitti.`,
  ],
  yellow: [
    ({ player }) => `Sarı kart: ${player}.`,
    ({ player }) => `Hakem sarı kartını ${player} için çıkardı.`,
    ({ player }) => `${player} sarı kart gördü.`,
    ({ player }) => `Hakem ${player} için sarı kartına başvurdu.`,
    ({ player }) => `${player} sarı kartla uyarıldı.`,
    ({ player, team }) => `${team} adına sarı kart gören isim ${player}.`,
  ],
  red: [
    ({ player }) => `Kırmızı kart! ${player} oyun dışı.`,
    ({ player }) => `Hakem kırmızı kartını gösterdi. ${player} sahadan ayrılıyor.`,
    ({ player, team }) => `${player} kırmızı kart gördü. ${team} sahada eksik kaldı.`,
    ({ player }) => `${player} için maç bitti. Hakemin kararı kırmızı kart.`,
    ({ player }) => `${player} kırmızı kartla oyundan atıldı!`,
    ({ player, team }) => `${team} bir kişi eksildi. Kırmızı kart gören isim ${player}.`,
  ],
  injury: [
    ({ player }) => `Kötü haber: ${player} sakatlandı.`,
    ({ player }) => `${player} sakatlık nedeniyle oyuna devam edemiyor.`,
    ({ player }) => `${player} sakatlandı ve sahadan ayrılıyor.`,
    ({ player }) => `Sakatlık! ${player} için maç erken sona erdi.`,
    ({ player, team }) => `${team} cephesinde sakatlık üzüntüsü. ${player} oyun dışı.`,
    ({ player }) => `${player} sakatlık sonucu sahayı terk ediyor.`,
  ],
} satisfies Record<MatchEventType, [Template, Template, Template, Template, Template, Template, ...Template[]]>;
