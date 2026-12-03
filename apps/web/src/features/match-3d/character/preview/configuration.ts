import { clampBody, DEFAULT_KIT, NEUTRAL_BODY, type BodyParams, type CharacterConfiguration } from "../config";
import type { CharacterClip } from "../animation-clips";

export const patterns = {
  solid: "Düz", vertical_stripes: "Dikey çizgili", horizontal_stripes: "Yatay çizgili",
  diagonal_stripes: "Çapraz çizgili", halves: "Yarım-yarım", gradient: "Gradyan",
} as const;

export type PreviewConfiguration = Omit<CharacterConfiguration, "kit"> & {
  kit: Omit<CharacterConfiguration["kit"], "pattern"> & { pattern: keyof typeof patterns };
  captain: boolean;
  goalkeeper: boolean;
};
export const defaults: PreviewConfiguration = {
  id: "onizleme", seed: 0, role: "player", body: NEUTRAL_BODY,
  kit: { ...DEFAULT_KIT, pattern: "vertical_stripes" },
  number: 10, captain: false, goalkeeper: false,
};
export const proportions = {
  height: "Boy", torsoWidth: "Genişlik", weight: "Kilo", shoulderWidth: "Omuz",
  torsoLength: "Gövde", armLength: "Kol", legLength: "Bacak", headSize: "Kafa",
} satisfies Record<Exclude<keyof BodyParams, "bodyColor">, string>;
export const roles = {
  player: "Saha oyuncusu", goalkeeper: "Kaleci", captain: "Kaptan", referee: "Hakem",
  assistantReferee: "Yan hakem", coach: "Teknik direktör", substitute: "Yedek oyuncu", training: "Antrenman oyuncusu",
} satisfies Record<CharacterConfiguration["role"], string>;
export const clipLabels = {
  idle: "Duruş", kickoff: "Başlama vuruşu", pass: "Kısa pas", long_ball: "Uzun pas", shot: "Şut",
  penalty: "Penaltı", penalty_missed: "Kaçan penaltı", goal_return: "Gol sonrası dönüş",
  corner: "Korner", free_kick: "Serbest vuruş", header: "Kafa vuruşu", save: "Kurtarış",
  tackle: "Ayakta müdahale", interception: "Pas arası", foul_committed: "Faul yapma", foul: "Faul alma",
  injury: "Sakatlanma", goal: "Gol sevinci", celebration: "Kayarak sevinme", yellow_card: "Sarı kart",
  red_card: "Kırmızı kart", show_card: "Kart gösterme", miss: "Hayal kırıklığı", offside: "Ofsayt işareti",
  extra_time: "Uzatma", shootout_start: "Penaltı atışları", shootout_kick: "Penaltı vuruşu", shootout_result: "Penaltı sonucu",
  half_time: "Devre arası", full_time: "Maç sonu", walk: "Yürüyüş", jog: "Hafif koşu", run: "Koşu",
  sprint: "Depar", backward_run: "Geri koşu", sidestep: "Yan adım", turn: "Yön değiştirme",
  accelerate: "Hızlanma", decelerate: "Yavaşlama", jump: "Zıplama", land: "İniş", dribble: "Top sürme",
  power_shot: "Sert şut", cross: "Orta", receive: "Top karşılama", control: "Top kontrolü",
  slide_tackle: "Kayarak müdahale", throw_in: "Taç", keeper_ready: "Kaleci hazır duruşu", catch: "Top tutma",
  dive_left: "Sola uçma", dive_right: "Sağa uçma", high_save: "Yüksek kurtarış", low_save: "Alçak kurtarış",
  punch: "Yumrukla uzaklaştırma", goal_kick: "Kale vuruşu", distribute: "Top dağıtma", handshake: "Tokalaşma",
  team_celebration: "Takım sevinci", fall: "Düşme", get_up: "Kalkma", whistle: "Hakem düdüğü",
} satisfies Record<CharacterClip, string>;

export function withProportion(config: PreviewConfiguration, field: keyof typeof proportions, value: number) {
  return { ...config, body: clampBody({ ...config.body, [field]: value }) };
}
