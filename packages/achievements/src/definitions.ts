export type AchievementRarity = "bronz" | "gümüş" | "altın";

interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: AchievementRarity;
}

export const ACHIEVEMENTS = [
  { id: "first-win", name: "İlk galibiyet", description: "Lig maçlarında ilk galibiyetini al.", icon: "flag", rarity: "bronz" },
  { id: "home-win", name: "Ev sahibi", description: "İç sahada bir maç kazan.", icon: "house", rarity: "bronz" },
  { id: "away-win", name: "Deplasman fatihi", description: "Deplasmanda bir maç kazan.", icon: "plane", rarity: "bronz" },
  { id: "first-draw", name: "Puanı paylaştık", description: "Bir lig maçında berabere kal.", icon: "handshake", rarity: "bronz" },
  { id: "clean-sheet", name: "Kale kapalı", description: "Bir maçı gol yemeden bitir.", icon: "shield", rarity: "bronz" },
  { id: "goal-rain", name: "Gol yağmuru", description: "Bir maçta en az 5 gol at.", icon: "cloud-rain", rarity: "gümüş" },
  { id: "big-win", name: "Farklı galibiyet", description: "Bir maçı en az 3 gol farkla kazan.", icon: "zap", rarity: "gümüş" },
  { id: "ten-wins", name: "On galibiyet", description: "Toplam 10 lig maçı kazan.", icon: "medal", rarity: "gümüş" },
  { id: "fifty-goals", name: "Elli gol", description: "Lig maçlarında toplam 50 gol at.", icon: "target", rarity: "altın" },
  { id: "unbeaten-five", name: "5 maç yenilmezlik", description: "Bir sezonda üst üste 5 maç yenilme.", icon: "shield-check", rarity: "gümüş" },
  { id: "win-streak-three", name: "Galibiyet serisi", description: "Bir sezonda üst üste 3 maç kazan.", icon: "flame", rarity: "gümüş" },
  { id: "clean-sheet-streak-three", name: "Savunma duvarı", description: "Bir sezonda üst üste 3 maçta gol yeme.", icon: "brick-wall", rarity: "gümüş" },
  { id: "champion", name: "Şampiyon", description: "1. Lig sezonunu birinci bitir.", icon: "crown", rarity: "altın" },
  { id: "survivor", name: "Küme düşmeden kurtuldu", description: "1. veya 2. Lig sezonunu düşme hattının bir sıra üstünde bitir.", icon: "life-buoy", rarity: "gümüş" },
  { id: "promoted", name: "Bir üst lige", description: "2. veya 3. Lig sezonunu ilk üçte bitir.", icon: "arrow-up", rarity: "gümüş" },
  { id: "top-tier-podium", name: "Zirveye yakın", description: "1. Lig sezonunu ilk üçte bitir.", icon: "trophy", rarity: "altın" },
  { id: "facility-builder", name: "İlk geliştirme", description: "Bir tesisi en az 2. seviyeye çıkar.", icon: "hammer", rarity: "bronz" },
  { id: "facility-master", name: "Tesis ustası", description: "Bir tesisi en az 5. seviyeye çıkar.", icon: "wrench", rarity: "gümüş" },
  { id: "stadium-master", name: "Stadyum ustası", description: "Stadyumu 10. seviyeye çıkar.", icon: "landmark", rarity: "altın" },
  { id: "training-master", name: "Gelişim merkezi", description: "Antrenman sahasını en az 5. seviyeye çıkar.", icon: "dumbbell", rarity: "gümüş" },
] as const satisfies readonly AchievementDefinition[];

export type AchievementId = (typeof ACHIEVEMENTS)[number]["id"];
