// Haber şablonları. Yeni şablon eklemek serbest: sadece ilgili listeye bir satır ekle.
// Kural: gerçek kulüp/oyuncu adı yazma; isimler her zaman ctx'ten gelir.
import type { NewsContext, NewsScenario } from "./scenario";
import { withSuffix } from "./suffix";

export type NewsTemplate = (ctx: NewsContext) => string;

const acc = (name: string) => withSuffix(name, "accusative");
const dat = (name: string) => withSuffix(name, "dative");
const gen = (name: string) => withSuffix(name, "genitive");

export const HEADLINE_TEMPLATES: Record<NewsScenario, readonly NewsTemplate[]> = {
  hatTrick: [
    (c) => `${c.scorer} hat-trick yaptı, ${c.winner} kazandı: ${c.winScore}`,
    (c) => `Üç gol, tek isim: ${c.scorer}! ${c.winner} ${dat(c.loser)} acımadı`,
    (c) => `${gen(c.loser)} kâbusu: ${c.scorer}`,
    (c) => `${c.scorer} şov yaptı, ${c.winner} ${acc(c.loser)} ${c.winScore} geçti`,
    (c) => `Hat-trick'li gece! ${c.winner}, ${c.scorer} ile güldü`,
  ],
  goalless: [
    (c) => `${c.home} ile ${c.away} yenişemedi: 0-0`,
    (c) => `Gol sesi çıkmadı: ${c.home} 0-0 ${c.away}`,
    (c) => `Kaleciler konuştu, ${c.home} ve ${c.away} puanları paylaştı`,
    (c) => `${gen(c.home)} sahasında sessiz gece: 0-0`,
    (c) => `Savunmalar kazandı: ${c.home} - ${c.away} maçında gol yok`,
  ],
  lateWinner: [
    (c) => `Son dakika golü ${dat(c.winner)} 3 puanı getirdi!`,
    (c) => `${c.minute}. dakikada gelen gol: ${c.winner} ${acc(c.loser)} ${c.winScore} yıktı`,
    (c) => `Nefes kesen final! ${c.winner} son anda güldü: ${c.winScore}`,
    (c) => `${c.loser} son dakikada yıkıldı: ${c.winner} ${c.winScore} kazandı`,
    (c) => `${c.winner} pes etmedi, ${c.minute}. dakikada maçı kopardı`,
  ],
  lateEqualizer: [
    (c) => `Son dakika golü ${dat(c.equalizer)} 1 puan getirdi`,
    (c) => `${c.equalizer} ${c.minute}. dakikada nefes aldı: ${c.home} ${c.score} ${c.away}`,
    (c) => `${c.other} son anda 2 puan bıraktı`,
    (c) => `Bitime dakikalar kala eşitlik: ${c.home} ${c.score} ${c.away}`,
    (c) => `${c.equalizer} vazgeçmedi, ${c.minute}. dakikada beraberliği yakaladı`,
  ],
  thrashing: [
    (c) => `${c.winner}, ${dat(c.loser)} fark attı: ${c.winScore}`,
    (c) => `${c.winner} ${c.awayWin ? "deplasmanda " : ""}fırtına gibi esti: ${c.winScore}!`,
    (c) => `${c.loser} için kâbus gibi gece: ${c.winScore}`,
    (c) => `Tek taraflı maç: ${c.winner} ${acc(c.loser)} ${c.winScore} ezdi`,
    (c) => `${gen(c.winner)} gol makinesi durmadı: ${c.winScore}`,
  ],
  goalFest: [
    (c) => `Gol yağmuru! ${c.home} ${c.score} ${c.away}`,
    (c) => `${c.home} - ${c.away} maçında ${c.total} gol!`,
    (c) => `Tribünler doydu: ${c.home} ${c.score} ${c.away}`,
    (c) => `Savunmalar tatile çıktı: ${c.total} gollü çılgın maç`,
    (c) => `Nefes kesen maçta ${c.total} gol: ${c.home} ${c.score} ${c.away}`,
  ],
  draw: [
    (c) => `${c.home} ile ${c.away} yenişemedi: ${c.score}`,
    (c) => `Puanlar paylaşıldı: ${c.home} ${c.score} ${c.away}`,
    (c) => `${gen(c.home)} sahasında beraberlik: ${c.score}`,
    (c) => `Kazanan çıkmadı: ${c.home} ${c.score} ${c.away}`,
    (c) => `${c.away} deplasmandan 1 puanla döndü: ${c.score}`,
  ],
  homeWin: [
    (c) => `${c.home} evinde güldü: ${c.winScore}`,
    (c) => `${c.home}, ${acc(c.away)} ${c.winScore} mağlup etti`,
    (c) => `İç saha avantajı işledi: ${c.home} ${c.score} ${c.away}`,
    (c) => `${c.home} taraftarının önünde 3 puanı aldı`,
    (c) => `${c.away} deplasmandan eli boş döndü: ${c.score}`,
  ],
  awayWin: [
    (c) => `${c.away} deplasmanda güldü: ${c.winScore}`,
    (c) => `${c.away}, ${acc(c.home)} kendi sahasında ${c.winScore} yendi`,
    (c) => `Deplasmandan 3 puan: ${c.away} ${c.winScore} kazandı`,
    (c) => `${c.home} evinde ${dat(c.away)} boyun eğdi: ${c.score}`,
    (c) => `${c.away}, ${acc(c.home)} kendi evinde sessizliğe gömdü`,
  ],
};

export const SUMMARY_TEMPLATES: Record<NewsScenario, readonly NewsTemplate[]> = {
  hatTrick: [
    (c) => `${c.scorer} attığı üç golle gecenin yıldızı oldu. ${c.winner}, ${acc(c.loser)} ${c.winScore} yenerek 3 puanı aldı.`,
    (c) => `${gen(c.loser)} savunması ${c.scorer} karşısında çaresiz kaldı. Maç ${c.home} ${c.score} ${c.away} bitti.`,
  ],
  goalless: [
    (c) => `${c.home} ile ${c.away} arasındaki maçta iki takım da gol yolunu bulamadı. Puanlar paylaşıldı.`,
    (c) => `Kaleciler ve savunmalar 90 dakika boyunca geçit vermedi. ${c.home} - ${c.away} maçı 0-0 sona erdi.`,
  ],
  lateWinner: [
    (c) => `Maçın kaderi ${c.minute}. dakikada belli oldu. ${c.winner}, ${acc(c.loser)} ${c.winScore} yenerek sahadan galip ayrıldı.`,
    (c) => `${c.loser} 1 puanı alacağını düşünürken ${c.minute}. dakikada yıkıldı. ${c.winner} ${c.winScore} kazandı.`,
  ],
  lateEqualizer: [
    (c) => `${c.equalizer}, ${c.minute}. dakikada bulduğu golle 1 puanı kurtardı. Maç ${c.home} ${c.score} ${c.away} bitti.`,
    (c) => `${c.other} galibiyete çok yaklaşmıştı ama ${c.minute}. dakikadaki gol her şeyi değiştirdi. Skor: ${c.score}.`,
  ],
  thrashing: [
    (c) => `${c.winner}, ${dat(c.loser)} nefes aldırmadı ve sahadan ${c.winScore} galip ayrıldı.`,
    (c) => `${gen(c.loser)} savunması gün boyu alarm verdi. ${c.winner}, maçı ${c.winScore} kazanarak moral depoladı.`,
  ],
  goalFest: [
    (c) => `${c.home} ile ${c.away} arasındaki maçta tam ${c.total} gol atıldı. Seyirciler skor tabelasını takip etmekte zorlandı: ${c.score}.`,
    (c) => `İki takımın hücumcuları sahne aldı, savunmalar dinlendi. ${c.home} - ${c.away} maçı ${c.score} bitti.`,
  ],
  draw: [
    (c) => `${c.home} ile ${c.away} kozlarını paylaştı. Maç ${c.score} sona erdi ve iki takım da 1 puan aldı.`,
    (c) => `Karşılıklı ataklarla geçen maçta kazanan çıkmadı. ${c.home} ${c.score} ${c.away}.`,
  ],
  homeWin: [
    (c) => `${c.home}, sahasında ${acc(c.away)} ${c.winScore} yenerek taraftarını sevindirdi.`,
    (c) => `${c.away} deplasmanda direndi ama yetmedi. ${c.home} maçı ${c.score} kazandı.`,
  ],
  awayWin: [
    (c) => `${c.away}, zorlu deplasmanda ${acc(c.home)} ${c.winScore} yenerek 3 puanla döndü.`,
    (c) => `${c.home} kendi seyircisi önünde istediğini alamadı. ${c.away} maçı ${c.winScore} kazandı.`,
  ],
};
