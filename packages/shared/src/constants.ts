// Oyun kurallarının sayısal karşılıkları. Kaynak: docs/GAME_DESIGN.md
// Bir değer değişecekse önce GAME_DESIGN.md güncellenir, sonra burası.

// --- Kadro (GAME_DESIGN §2) ---
/** Kuruluşta oluşturulması zorunlu oyuncu sayısı: ne eksik ne fazla. */
export const SQUAD_SIZE_AT_CREATION = 25;
/** Öneri: kuruluşta en az bu kadar kaleci. */
export const MIN_GOALKEEPERS_AT_CREATION = 2;
/** Öneri: sezon içi kadro sınırları (transferlerden sonra). */
export const SQUAD_MIN_IN_SEASON = 18;
export const SQUAD_MAX_IN_SEASON = 30;

export const PLAYER_MIN_AGE = 17;
export const PLAYER_MAX_AGE = 34;

// --- Özellikler (GAME_DESIGN §3) ---
export const ATTRIBUTE_MIN = 1;
export const ATTRIBUTE_MAX = 100;
/** Herkes eşit başlar: tüm özellikler bu değerle başlar. */
export const STARTING_ATTRIBUTE = 50;

// --- Dünya ve lig (GAME_DESIGN §4–6) ---
/** Yeni dünya tek ligle başlar; alt ligleri yönetici ekler. */
export const LEAGUES_PER_WORLD = 1;
export const CLUBS_PER_LEAGUE = 16;
/** Çift devre: (16 - 1) × 2 */
export const ROUNDS_PER_SEASON = (CLUBS_PER_LEAGUE - 1) * 2;
export const MATCH_INTERVAL_DAYS = 2;
/** Son maç gününden yeni sezonun ilk maç gününe kadar geçen gün. */
export const SEASON_BREAK_DAYS = 4;
/** Dünya kurulduğu günden ilk maç gününe kadar geçen gün. */
export const WORLD_FIRST_MATCH_DAYS = 2;
/** İstanbul saatiyle gün başlangıcından itibaren dakika, bitiş hariç. */
export const MATCH_WINDOWS = [[600, 720], [900, 1020]] as const;
export const MATCH_FALLBACK_WINDOWS = [
  [[540, 780], [840, 1080]],
  [[540, 1320]],
] as const;
export const MATCH_SLOT_MINUTES = 15;
export const MAX_CONCURRENT_LEAGUE_MATCHES = 2;
/** @deprecated Kapsam dışındaki rehber ekranı için eski saat. */
export const MATCH_KICKOFF_TIME = "21:00";
export const MATCH_TIMEZONE = "Europe/Istanbul";
export const LIVE_MATCH_OPENS_BEFORE_MS = 5 * 60_000;
/** Her lig arasında düşen ve çıkan takım sayısı. */
export const PROMOTION_RELEGATION_SPOTS = 3;
export const POINTS_FOR_WIN = 3;
export const POINTS_FOR_DRAW = 1;
export const POINTS_FOR_LOSS = 0;

// --- Tesisler (GAME_DESIGN §10) ---
export const FACILITY_MIN_LEVEL = 1;
export const FACILITY_MAX_LEVEL = 10;

// --- Transfer (GAME_DESIGN §11) ---
export const AUCTION_DURATION_HOURS = 24;
/** Öneri: son dakikalarda teklif gelirse süre bu kadar uzar. */
export const AUCTION_EXTENSION_MINUTES = 5;

// --- Diğer ---
/** Öneri: bu kadar gün girmeyen menajerin kulübü bota geçer. */
export const INACTIVE_MANAGER_DAYS = 14;

export const HALF_TIME_BREAK_MS = 3 * 60_000;
