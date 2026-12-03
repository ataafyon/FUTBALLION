import {
  ATTRIBUTE_MAX,
  AUCTION_DURATION_HOURS,
  AUCTION_EXTENSION_MINUTES,
  CLUBS_PER_LEAGUE,
  FACILITY_LABELS,
  FACILITY_MIN_LEVEL,
  HALF_TIME_BREAK_MS,
  LEAGUES_PER_WORLD,
  MATCH_INTERVAL_DAYS,
  MATCH_WINDOWS,
  PLAYER_MAX_AGE,
  PLAYER_MIN_AGE,
  PROMOTION_RELEGATION_SPOTS,
  ROUNDS_PER_SEASON,
  SQUAD_SIZE_AT_CREATION,
  STARTING_ATTRIBUTE,
} from "@futballion/shared";

/** Gün başlangıcından dakika → "10:00". */
function clock(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Maç pencereleri (GAME_DESIGN §5): "10:00–12:00 ve 15:00–17:00". */
export const MATCH_WINDOWS_TEXT = MATCH_WINDOWS.map(([start, end]) => `${clock(start)}–${clock(end)}`).join(" ve ");

const HALF_TIME_BREAK_MINUTES = HALF_TIME_BREAK_MS / 60_000;

export const guideSections = [
  {
    id: "esit-baslangic",
    title: "Eşit başlangıç",
    icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8",
    description: `Kulübüne bir ad ve arma seç, ardından kadron için tam ${SQUAD_SIZE_AT_CREATION} oyuncu oluştur. Her oyuncunun bütün özellikleri ${STARTING_ATTRIBUTE}/${ATTRIBUTE_MAX} ile başlar. Takımını taktik, antrenman ve transfer kararlarınla geliştirirsin.`,
  },
  {
    id: "dunya-ve-ligler",
    title: "Dünya ve ligler",
    icon: "M3 5h18v14H3zM12 5v14M3 9h4v6H3m18-6h-4v6h4m-6-3a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    description: `Her dünya ${LEAGUES_PER_WORLD} ligle başlar, her ligde ${CLUBS_PER_LEAGUE} kulüp var. Menajer sayısı arttıkça alt ligler eklenir; yeni lig sezon arasında açılır. Sezon ${ROUNDS_PER_SEASON} hafta sürer. Üst ligi olan kademelerde ilk ${PROMOTION_RELEGATION_SPOTS} takım yükselir, alt ligi olan kademelerde son ${PROMOTION_RELEGATION_SPOTS} takım düşer; tek lig varken düşme olmaz. En üst ligi lider bitiren kulüp dünya şampiyonu olur. Menajer olmayan kulüpleri botlar yönetir. Dünyaya yalnızca sezon başında, boş kulübü olan en alt lige katılınır; sezon başladıysa bekleme listesine girersin.`,
  },
  {
    id: "mac-saatleri",
    title: "Maç saatleri",
    icon: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
    description: `Her takım ${MATCH_INTERVAL_DAYS} günlük turda bir maç oynar. Maçlar Türkiye saatiyle ${MATCH_WINDOWS_TEXT} arasında başlar; maçının saatini fikstürde görürsün. Kadro ve taktik maçın başlama saatinde kilitlenir, seçimlerini bu saatten önce kaydet. Maç iki yarı oynanır. ${HALF_TIME_BREAK_MINUTES} dakikalık devre arasında takım talimatlarını ve oyuncu değişikliklerini kaydedebilirsin; bunlar ikinci yarı başlarken uygulanır.`,
  },
  {
    id: "taktikler",
    title: "Taktikler",
    icon: "M4 4l5 5m0-5L4 9m13 10 4-4-4-4m4 4h-6a6 6 0 0 1-6-6m0 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    description: "Dizilişini, ilk kadronu ve yedeklerini seç. Hücuma ağırlık verirsen takımın daha sık atak yapar, ancak rakibin pozisyonları daha tehlikeli olur. Presi, tempoyu, savunma hattını ve pas tarzını rakibine göre ayarla.",
  },
  {
    id: "antrenman-ve-yas",
    title: "Antrenman ve yaş",
    icon: "M3 10v4m3-7v10m3-12v14m6-14v14m3-12v10m3-7v4M9 12h6",
    description: `Kadro kurarken ${PLAYER_MIN_AGE}–${PLAYER_MAX_AGE} yaş arasında oyuncular seçebilirsin. Genç oyuncular antrenman ve maç süresiyle daha hızlı gelişir, deneyimli oyuncuların gelişimi ise yavaşlar ve ileri yaşlarda özellikleri düşebilir. Yoğun antrenman gelişimi hızlandırır, ancak kondisyonu düşürür ve sakatlık riskini artırır. Oyuncular sezon sonunda bir yaş büyür.`,
  },
  {
    id: "tesisler",
    title: "Tesisler",
    icon: "M3 21h18M5 21V10h14v11M3 10l9-6 9 6M9 21v-6h6v6",
    description: `Her tesis ${FACILITY_MIN_LEVEL}. seviyeden başlar. ${FACILITY_LABELS.stadium} büyüdükçe bilet gelirin artar. ${FACILITY_LABELS.trainingGround} oyuncularının daha hızlı gelişmesini sağlar. ${FACILITY_LABELS.physioClinic} sakat oyuncuların daha çabuk iyileşmesini sağlar ve antrenmanda sakatlanma riskini azaltır. ${FACILITY_LABELS.fitnessCenter} maçtan sonra kondisyonun daha hızlı toparlanmasını sağlar. Tesis geliştirmek bütçe ve inşaat süresi gerektirir.`,
  },
  {
    id: "acik-artirma",
    title: "Açık artırma",
    icon: "M4 17 14 7m-2-4 6 6m-8-4 6 6m0-8 4 4M3 21h12m-4-7 5 5",
    description: `Oyuncunu satışa çıkarırken başlangıç fiyatını sen belirlersin. Açık artırma ${AUCTION_DURATION_HOURS} saat sürer ve en yüksek teklifi veren kulüp kazanır. Yeni teklif, en yüksek tekliften en az %5 fazla olmalıdır. Teklifin en yüksek olduğu sürece tutar bütçende bloke edilir. Son ${AUCTION_EXTENSION_MINUTES} dakikada yeni teklif gelirse süre ${AUCTION_EXTENSION_MINUTES} dakika uzar.`,
  },
  {
    id: "rozetler",
    title: "Rozetler",
    icon: "M18 8a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-10 5-2 8 6-3 6 3-2-8m-6-5 1.5 1.5L14 7",
    description: "İlk lig galibiyetin, gol yemeden bitirdiğin bir maç veya üst lige çıkman sana rozet kazandırır. Tesislerini geliştirerek de yeni rozetler alabilirsin. Rozetler bronz, gümüş ve altın olarak gelir.",
  },
] as const;

export const tacticExamples = [
  ["Yüksek pres", "Maça daha fazla atakla başlarsın.", "Son bölümde daha seyrek atak yaparsın."],
  ["Yüksek tempo", "Daha sık atak yaparsın.", "Rakibin de daha sık atak yapar."],
  ["Önde savunma", "Rakibin daha seyrek atak yapar.", "Yakaladığı pozisyonlar daha tehlikeli olur."],
  ["Kısa pas", "Pozisyonlarının gol olma ihtimali artar.", "Daha seyrek atak yaparsın."],
] as const;
