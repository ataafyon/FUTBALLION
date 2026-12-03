import type { MatchEventType } from "@futballion/shared";

interface EventContext {
  team: string;
  player: string;
  replacement: string;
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
    ({ player, team }) => `${team} bir kişi eksik kaldı. Kırmızı kart gören isim ${player}.`,
  ],
  injury: [
    ({ player }) => `Kötü haber: ${player} sakatlandı.`,
    ({ player }) => `${player} sakatlık nedeniyle oyuna devam edemiyor.`,
    ({ player }) => `${player} sakatlandı ve sahadan ayrılıyor.`,
    ({ player }) => `Sakatlık! ${player} için maç erken sona erdi.`,
    ({ player, team }) => `${team} cephesinde sakatlık üzüntüsü. ${player} oyun dışı.`,
    ({ player }) => `${player} sakatlık sonucu sahayı terk ediyor.`,
  ],
  substitution: [
    ({ player, replacement }) => `Oyuncu değişikliği: ${player} çıkıyor, ${replacement} giriyor.`,
    ({ player, replacement, team }) => `${team} oyuncu değiştiriyor. ${player} yerine ${replacement} oyunda.`,
    ({ player, replacement }) => `${player} kenara geliyor ve ${replacement} sahaya giriyor.`,
    ({ player, replacement, team }) => `${team} kulübesinden hamle geldi. ${player} çıkıyor, ${replacement} oyuna katılıyor.`,
    ({ player, replacement }) => `${player} sahadan ayrılıyor. Yerine ${replacement} giriyor.`,
    ({ player, replacement, team }) => `${team} değişikliğini yaptı. ${player} yerini ${replacement} adlı oyuncuya bıraktı.`,
  ],
  corner: [
    ({ team }) => `${team} korner kazandı.`,
    ({ player }) => `Korner atışını ${player} kullanıyor.`,
    ({ team }) => `Top kornere çıktı, ${team} için duran top fırsatı.`,
    ({ player }) => `${player} köşe bayrağına gidiyor.`,
    ({ team }) => `${team} korner atışıyla ceza sahasını yokluyor.`,
    ({ player, team }) => `${team} kornerde, topun başında ${player}.`,
  ],
  free_kick: [
    ({ team }) => `${team} tehlikeli bölgede serbest vuruş kazandı.`,
    ({ player }) => `Serbest vuruşun başında ${player}.`,
    ({ player }) => `${player} frikiği kullanmaya hazırlanıyor.`,
    ({ team }) => `Faul! ${team} için serbest vuruş.`,
    ({ player }) => `Duvar kuruldu, ${player} topun başında.`,
    ({ player, team }) => `${team} adına serbest vuruşu ${player} kullanacak.`,
  ],
  penalty: [
    ({ team }) => `Penaltı! Hakem ${team} lehine beyaz noktayı gösterdi!`,
    ({ player }) => `Penaltıyı ${player} kullanıyor.`,
    ({ player }) => `${player} topu beyaz noktaya koydu.`,
    ({ team }) => `Ceza sahasında faul! ${team} penaltı kazandı.`,
    ({ player }) => `Gözler ${player} üzerinde, penaltı atışı geliyor.`,
    ({ player, team }) => `${team} için büyük fırsat: penaltıda ${player}.`,
  ],
  penalty_missed: [
    ({ player }) => `${player} penaltıyı kaçırdı!`,
    ({ player }) => `Kaleci kurtardı! ${player} penaltıdan yararlanamadı.`,
    ({ player }) => `Penaltı golle sonuçlanmadı, ${player} üzgün.`,
    ({ player }) => `${player} vurdu, top gole gitmedi!`,
    ({ team }) => `${team} penaltıdan gol çıkaramadı.`,
    ({ player, team }) => `${team} şaşkın: ${player} penaltıyı değerlendiremedi.`,
  ],
} satisfies Record<MatchEventType, [Template, Template, Template, Template, Template, Template, ...Template[]]>;
