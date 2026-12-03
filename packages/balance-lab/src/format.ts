import type { BalanceReport } from "./index";

const decimal = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Sıfıra yuvarlanan küçük negatifler "-0,00" değil "0,00" yazılır. */
function formatDecimal(value: number): string {
  const text = decimal.format(value);
  return text === "-0,00" ? "0,00" : text;
}
const percent = new Intl.NumberFormat("tr-TR", { style: "percent", maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat("tr-TR");

export function formatReport(report: BalanceReport): string {
  const { perMatch, homeAdvantage, points, tactics, development } = report;
  const tacticRow = (label: string, tactic: typeof tactics.balanced) =>
    `| ${label} | ${integer.format(tactic.played)} | ${integer.format(tactic.wins)} | ${tactic.played ? percent.format(tactic.winRate) : "—"} |`;
  const ageRow = (label: string, group: typeof development.young) =>
    `| ${label} | ${integer.format(group.players)} | ${group.players ? formatDecimal(group.meanChange) : "—"} |`;

  return [
    "FUTBALLION Denge Laboratuvarı",
    `${integer.format(report.seasons)} sezon · ${integer.format(report.matches)} maç · Tohum ${report.seed}`,
    "Her sezon eşit özelliklerle başlayan 16 bot kulübüyle oynanır.",
    "",
    "| Maç başına | Ortalama |",
    "| --- | ---: |",
    `| Gol | ${formatDecimal(perMatch.goals)} |`,
    `| Sarı kart | ${formatDecimal(perMatch.yellowCards)} |`,
    `| Kırmızı kart | ${formatDecimal(perMatch.redCards)} |`,
    `| Maç sakatlığı | ${formatDecimal(perMatch.injuries)} |`,
    "",
    "| Ev sahibi avantajı | Değer |",
    "| --- | ---: |",
    `| Ev sahibi galibiyeti | ${percent.format(homeAdvantage.homeWinRate)} |`,
    `| Deplasman galibiyeti | ${percent.format(homeAdvantage.awayWinRate)} |`,
    `| Beraberlik | ${percent.format(homeAdvantage.drawRate)} |`,
    `| Galibiyet farkı (yüzde puan) | ${formatDecimal(homeAdvantage.winRateDifference * 100)} |`,
    `| Maç başına gol farkı | ${formatDecimal(homeAdvantage.goalsPerMatchDifference)} |`,
    "",
    `Sezon sonu puanı · En düşük ${points.min} · Ortalama ${formatDecimal(points.mean)} · En yüksek ${points.max}`,
    "| Puan | Takım-sezon sayısı |",
    "| ---: | ---: |",
    ...Object.entries(points.histogram).map(([value, count]) => `| ${value} | ${integer.format(count)} |`),
    "",
    "| Oyun tarzı (4-4-2) | Maç | Galibiyet | Oran |",
    "| --- | ---: | ---: | ---: |",
    tacticRow("Hücum", tactics.attacking),
    tacticRow("Dengeli", tactics.balanced),
    tacticRow("Savunma", tactics.defensive),
    "",
    "Her tur sonrası uygun oyuncular 90 dakika orta yoğunlukta fizik antrenmanı yapar (tesis seviyesi 1).",
    "Yaş grupları sezon başındaki yaşa göre, özellik değişimi sezon geçişindeki gerileme dahil hesaplanır.",
    "| Yaş grubu | Oyuncu | Ortalama ağırlıklı özellik değişimi |",
    "| --- | ---: | ---: |",
    ageRow("17–21", development.young),
    ageRow("22–29", development.adult),
    ageRow("30–34", development.veteran),
  ].join("\n");
}
