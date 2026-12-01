/** GAME_DESIGN §2 yaş tablosu. */
export function developmentExpectation(age: number) {
  if (age <= 21) return "Hızlı";
  if (age <= 29) return "Orta";
  return "Yavaş";
}
