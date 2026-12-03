// Canlı maç "senaryosu" (match script): maç motorunun sonucundan üretilen, saniye saniye oynatılabilir
// eylem listesi. 2D/3D maç izleme, spiker metni ve sesi HEPSİ bu sözleşmeyi kullanır.
// Kural: bir eylemin spiker cümlesi `t` anında görünür/okunur, oyuncu da aynı `t` anında o hareketi yapmaya başlar.
// Bu dosya ortak sözleşmedir; değiştirmek için önce issue açın (bkz. docs/CANLI_MAC.md).

/** Saha koordinatı, metre. x: 0 (ev sahibinin kalesi) → 105 (deplasmanın kalesi), y: 0 (sol çizgi) → 68. */
export interface PitchPoint {
  x: number;
  y: number;
}

export type Side = "home" | "away";

export type Role = "GK" | "DF" | "MF" | "FW";

export type ActionKind =
  | "kickoff" // santra
  | "pass" // pas
  | "long_ball" // uzun top / orta
  | "dribble" // top sürme
  | "tackle" // top kapma (actor kapar, target topu kaybeder)
  | "interception" // pas arası
  | "shot" // şut (sonucu bir sonraki eylem: goal / save / miss)
  | "header" // kafa vuruşu (sonucu bir sonraki eylem)
  | "save" // kaleci kurtarışı (actor = kaleci)
  | "miss" // top dışarı / direk
  | "goal" // gol (actor = golü atan)
  | "celebration" // gol sevinci
  | "goal_return" // gol sonrası topu santraya gönderme
  | "foul" // faul (actor yapan, target yapılan)
  | "yellow_card" // sarı kart (actor = kartı gören)
  | "red_card"
  | "corner" // korner atışı
  | "free_kick" // serbest vuruş
  | "penalty" // penaltı vuruşu
  | "penalty_missed"
  | "offside"
  | "injury" // sakatlık (actor yerde kalır)
  | "substitution" // oyuncu değişikliği (actor çıkan, target giren)
  | "half_time"
  | "extra_time"
  | "shootout_start"
  | "shootout_kick"
  | "shootout_result"
  | "full_time";

export interface TeamInfo {
  name: string;
  shortName: string;
  /** Forma ana rengi, #rrggbb */
  primaryColor: string;
  /** Şort / detay rengi, #rrggbb */
  secondaryColor: string;
}

export interface ScriptPlayer {
  id: string;
  side: Side;
  number: number;
  /** Ekranda gösterilecek kısa ad (soyadı). */
  name: string;
  role: Role;
  /** Dizilişteki temel yeri (ev sahibi soldan sağa hücum eder; deplasman için ayna). */
  home: PitchPoint;
}

export interface BallPath {
  from: PitchPoint;
  to: PitchPoint;
  /** Yolun en yüksek noktası, metre (0 = yerden pas). */
  height: number;
  /** progress, vuruş ile eylem sonu arasındaki sürenin oranıdır. */
  shot?: {
    startZ: number;
    arc: number;
    crossing?: PitchPoint & { z: number; progress: number };
    netImpact?: PitchPoint & { z: number; progress: number };
    /** Top çizgiyi geçerken direğin dış kenarına sürttü. */
    grazedPost?: true;
    /** Autta topun saha dışındaki görsel durma noktası. */
    stop?: PitchPoint;
  };
}

export interface ScriptAction {
  id: string;
  /** Oynatma zamanı: başlama düdüğünden itibaren milisaniye. Eylemler t'ye göre sıralıdır. */
  t: number;
  /** Eylemin süresi, milisaniye (hareket + topun yolu bu sürede tamamlanır). */
  duration: number;
  /** Vuruş hazırlığı, milisaniye. Top bu süreden sonra yola çıkar. */
  windupMs?: number;
  /** Top hedefe eylem tamamlanmadan ulaşırsa uçuş süresi. */
  flightMs?: number;
  /** Santra veya devre arası hazırlığının aşaması. */
  restart?: "goal" | "half_time" | "half_time_exit";
  /** Santrada aktif oyuncuların yerleri. */
  kickoffPositions?: Record<string, PitchPoint>;
  /** Duran topun vuruş anına kadar oyuncuların yerleşeceği noktalar. */
  setPiecePositions?: Record<string, PitchPoint>;
  /** Ekranda gösterilen maç dakikası (1–90+). */
  minute: number;
  kind: ActionKind;
  highlight: boolean;
  shootout?: { scored: boolean; home: number; away: number; playerName: string };
  side: Side | null;
  /** Eylemi yapan oyuncu (ScriptPlayer.id). */
  actor?: string;
  /** Eylemden etkilenen ikinci oyuncu: pası alan, faul yapılan, kartı gören vb. */
  target?: string;
  /** Topun bu eylemdeki yolu; top hareket etmiyorsa yok. */
  ball?: BallPath;
  /** Spikerin bu anda söylediği cümle (Türkçe). */
  commentary: string;
  /** Eylem bittikten sonraki skor. */
  score: { home: number; away: number };
}

export interface MatchScript {
  matchId: string;
  home: TeamInfo;
  away: TeamInfo;
  players: ScriptPlayer[];
  actions: ScriptAction[];
  /** Senaryonun toplam süresi, milisaniye (canlı maç gerçek zamanda bu kadar sürer). */
  durationMs: number;
  /** Senaryoya uygulanan oynatma çarpanı. */
  speed?: number;
}
