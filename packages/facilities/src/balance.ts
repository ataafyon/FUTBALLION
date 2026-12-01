// A3-06 için geçici oyun parası tutarları. İlk yükseltmeler erişilebilir kalsın
// diye inşaat maliyeti karesel, düzenli giderler öngörülebilsin diye bakım
// maliyeti doğrusal artar. Bakım ve mağaza geliri maç günü başına hesaplanır.
export const FACILITY_BALANCE = {
  minLevel: 1,
  maxLevel: 10,
  millisecondsPerDay: 86_400_000,
  // upgradeBase seviye 2 inşaat bedeli, maintenanceBase seviye 1 bakım bedeli.
  stadium: { upgradeBase: 120_000, maintenanceBase: 2_000, capacity: 5_000, seatsPerLevel: 1_000 },
  trainingGround: { upgradeBase: 80_000, maintenanceBase: 1_200, growthPerLevel: 0.05 },
  physioClinic: { upgradeBase: 65_000, maintenanceBase: 1_000, durationReductionPerLevel: 0.04 },
  fitnessCenter: { upgradeBase: 55_000, maintenanceBase: 900, conditionPointsPerLevel: 1 },
  fanShop: { upgradeBase: 45_000, maintenanceBase: 750, incomePerLevel: 2_000 },
  // Gençlik akademisi (sahibin kuralı, 2026-12-01): seviye 1 → 240 saat ve 40 güç, seviye 10 → 72 saat ve 50 güç; aradakiler doğrusal.
  youthAcademy: { upgradeBase: 50_000, maintenanceBase: 800, trainingHoursAtMin: 240, trainingHoursAtMax: 72, attributeAtMin: 40, attributeAtMax: 50, playerAge: 16 },
} as const;
