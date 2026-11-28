// Rozet ekranı: @futballion/achievements için bağlam (context) hazırlama (saf, testli).
import { ACHIEVEMENTS, evaluateAchievements, type AchievementContext, type AchievementId } from "@futballion/achievements";
import { calculateStandings } from "@futballion/league";
import { ROUNDS_PER_SEASON, type Club, type LeagueTier } from "@futballion/shared";
import type { LocalSeason } from "@/features/season/lib/types";

/** Demo sezon 3. Lig'de oynanır (features/season). */
export const DEMO_TIER: LeagueTier = 3;

export type AchievementView = (typeof ACHIEVEMENTS)[number] & { earned: boolean };

/**
 * Kullanıcının kulübü için bağlam:
 * - maçlar: demo sezonun tüm fikstürü (oynanmamışlar değerlendirmede yok sayılır)
 * - puan tablosu: sezon bittiyse "tamamlandı" olarak işaretlenir (çıkış/şampiyonluk rozetleri için)
 * - tesisler: tesisler ekranının demo verisi (yoksa hepsi 1. seviye sayılır)
 */
export function buildAchievementContext(
  season: LocalSeason,
  facilities: Readonly<Partial<Club["facilities"]>> = {},
  tier: LeagueTier = DEMO_TIER,
): AchievementContext | null {
  const user = season.clubs.find((c) => c.isUser);
  if (!user) return null;
  return {
    clubId: user.id,
    matches: season.fixtures,
    standings: [
      {
        tier,
        completed: season.nextRound > ROUNDS_PER_SEASON,
        rows: calculateStandings(season.clubs.map((c) => c.id), season.fixtures),
      },
    ],
    facilities,
  };
}

/** Tüm rozetler tanım sırasıyla; kazanılanlar işaretli. */
export function achievementViews(earned: readonly AchievementId[]): AchievementView[] {
  const set = new Set<AchievementId>(earned);
  return ACHIEVEMENTS.map((a) => ({ ...a, earned: set.has(a.id) }));
}

export function evaluateSeason(
  season: LocalSeason | null,
  facilities: Readonly<Partial<Club["facilities"]>> = {},
): AchievementView[] {
  const context = season ? buildAchievementContext(season, facilities) : null;
  return achievementViews(context ? evaluateAchievements(context) : []);
}

/** "20 rozetten 4'ü kazanıldı" ve ilerleme yüzdesi. */
export function achievementSummary(views: readonly AchievementView[]): { earned: number; total: number; percent: number; text: string } {
  const earned = views.filter((v) => v.earned).length;
  const total = views.length;
  const percent = total === 0 ? 0 : Math.round((earned / total) * 100);
  return { earned, total, percent, text: `${total} rozetten ${earned}'${suffixFor(earned)} kazanıldı` };
}

/** "4'ü", "3'ü", "1'i", "6'sı"… sayıya göre Türkçe iyelik eki. */
export function suffixFor(n: number): string {
  if (n === 0) return "ı";
  const last = n % 10;
  const tens = Math.floor(n / 10) % 10;
  const word = last !== 0 ? last : tens !== 0 ? tens * 10 : 100;
  const map: Record<number, string> = {
    1: "i", 2: "si", 3: "ü", 4: "ü", 5: "i", 6: "sı", 7: "si", 8: "i", 9: "u",
    10: "u", 20: "si", 30: "u", 40: "ı", 50: "si", 60: "ı", 70: "i", 80: "i", 90: "ı", 100: "ü",
  };
  return map[word] ?? "i";
}
