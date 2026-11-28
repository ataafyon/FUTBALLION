import { DEFAULT_TEAM_INSTRUCTIONS, FORMATIONS, STARTING_ATTRIBUTES, type Team, type Position, type TeamInstructions } from "../../shared/src/index";
import { expect, it } from "vitest";
import { ratingFromAttributes, simulateMatch, simulateMatchWithTactics, type MatchSide } from "./index";

const SEEDS = 2000;
const lineup: Position[] = ["GK", "DF", "DF", "DF", "DF", "MF", "MF", "MF", "MF", "FW", "FW"];

function makeTeam(id: string): Team {
  return {
    id,
    name: id,
    lineup: lineup.map((position, index) => ({
      id: `${id}-${index}`,
      name: `Oyuncu ${index + 1}`,
      position,
      rating: ratingFromAttributes(position, STARTING_ATTRIBUTES),
    })),
  };
}

const home = makeTeam("ev");
const away = makeTeam("dep");
type Choices = Partial<TeamInstructions> & Pick<MatchSide, "formation">;

function side(team: Team, { formation, ...instructions }: Choices = {}): MatchSide {
  return { team, formation, instructions: { ...DEFAULT_TEAM_INSTRUCTIONS, ...instructions } };
}

function measure(choices: Choices = {}, atHome = true) {
  const first = side(home, atHome ? choices : {});
  const second = side(away, atHome ? {} : choices);
  let scored = 0;
  let conceded = 0;
  let early = 0;
  let late = 0;
  let wins = 0;
  let losses = 0;
  let attacks = 0;
  let opponentAttacks = 0;
  for (let seed = 0; seed < SEEDS; seed++) {
    const result = simulateMatchWithTactics(first, second, seed);
    const ownGoals = atHome ? result.homeGoals : result.awayGoals;
    const opponentGoals = atHome ? result.awayGoals : result.homeGoals;
    scored += ownGoals;
    conceded += opponentGoals;
    wins += Number(ownGoals > opponentGoals);
    losses += Number(ownGoals < opponentGoals);
    for (const event of result.events) {
      if (event.type !== "goal" && event.type !== "chance") continue;
      if (event.teamId !== (atHome ? home.id : away.id)) {
        opponentAttacks++;
        continue;
      }
      attacks++;
      if (event.type !== "goal") continue;
      if (event.minute <= 60) early++;
      else late++;
    }
  }
  return { scored, conceded, early, late, wins, losses, attacks, opponentAttacks };
}

const balanced = measure();

function report(label: string, values: number[]) {
  console.info(label, values.map((value) => value.toFixed(3)).join(" / "));
}

it("aynı tohum ve taktik aynı sonucu verir, eski giriş noktası varsayılanları kullanır", () => {
  const attacking = side(home, { style: "attacking", pressing: "high", formation: "4-3-3" });
  expect(simulateMatchWithTactics(attacking, side(away), 42))
    .toEqual(simulateMatchWithTactics(attacking, side(away), 42));
  expect(simulateMatch(home, away, 42)).toEqual(simulateMatchWithTactics(side(home), side(away), 42));
});

it.each(["attacking", "defensive"] as const)("%s oyun tarzı atılan ve yenilen golleri aynı yönde etkiler", (style) => {
  const result = measure({ style });
  const direction = style === "attacking" ? 1 : -1;
  const scoredDelta = result.scored - balanced.scored;
  const concededDelta = result.conceded - balanced.conceded;
  expect(direction * scoredDelta).toBeGreaterThan(0);
  expect(direction * concededDelta).toBeGreaterThan(0);
  report(style + " (atılan / yenilen gol farkı)", [scoredDelta / SEEDS, concededDelta / SEEDS]);
});

it("4-3-3 daha çok gol atar, 5-3-2 daha az gol yer", () => {
  const front = measure({ formation: "4-3-3" });
  const back = measure({ formation: "5-3-2" });
  expect(front.scored).toBeGreaterThan(back.scored);
  expect(back.conceded).toBeLessThan(front.conceded);
  report("4-3-3 eksi 5-3-2 (atılan / yenilen gol farkı)", [
    (front.scored - back.scored) / SEEDS, (front.conceded - back.conceded) / SEEDS,
  ]);
});

it("yüksek pres ilk 60 dakikada golü artırır, son 30 dakikada azaltır", () => {
  const high = measure({ pressing: "high" });
  const low = measure({ pressing: "low" });
  expect(high.early).toBeGreaterThan(balanced.early);
  expect(high.late).toBeLessThan(balanced.late);
  expect(low.early).toBeLessThan(balanced.early);
  expect(low.late).toBeGreaterThan(balanced.late);
  report("yüksek pres (ilk 60 / son 30 gol farkı)", [
    (high.early - balanced.early) / SEEDS, (high.late - balanced.late) / SEEDS,
  ]);
});

it("yüksek tempo iki takımın da atak sayısını ve toplam golü artırır", () => {
  const high = measure({ tempo: "high" });
  const low = measure({ tempo: "low" });
  expect(high.attacks).toBeGreaterThan(low.attacks);
  expect(high.opponentAttacks).toBeGreaterThan(low.opponentAttacks);
  expect(high.scored + high.conceded).toBeGreaterThan(low.scored + low.conceded);
  report("yüksek ve düşük tempo (toplam gol)", [
    (high.scored + high.conceded) / SEEDS, (low.scored + low.conceded) / SEEDS,
  ]);
});

it("yüksek hat rakibin atak sayısını düşürür, atak başına gol oranını artırır", () => {
  const high = measure({ defensiveLine: "high" });
  const low = measure({ defensiveLine: "low" });
  expect(high.opponentAttacks).toBeLessThan(low.opponentAttacks);
  expect(high.conceded / high.opponentAttacks).toBeGreaterThan(low.conceded / low.opponentAttacks);
  report("yüksek / düşük hat (rakip atak ve gol yüzdesi)", [
    high.opponentAttacks / SEEDS, low.opponentAttacks / SEEDS,
    100 * high.conceded / high.opponentAttacks, 100 * low.conceded / low.opponentAttacks,
  ]);
});

it("kısa pas atak sayısını düşürür, atak başına gol oranını artırır", () => {
  const short = measure({ passing: "short" });
  const long = measure({ passing: "long" });
  expect(short.attacks).toBeLessThan(long.attacks);
  expect(short.scored / short.attacks).toBeGreaterThan(long.scored / long.attacks);
  report("kısa / uzun pas (atak ve gol yüzdesi)", [
    short.attacks / SEEDS, long.attacks / SEEDS, 100 * short.scored / short.attacks, 100 * long.scored / long.attacks,
  ]);
});

it("varsayılan taktiklerde gol ortalaması 2–3,5 ve ev sahibi avantajı var", () => {
  const average = (balanced.scored + balanced.conceded) / SEEDS;
  expect(average).toBeGreaterThanOrEqual(2);
  expect(average).toBeLessThanOrEqual(3.5);
  expect(balanced.wins).toBeGreaterThan(balanced.losses);
  report("varsayılan (toplam gol / ev galibiyeti % / deplasman galibiyeti %)", [
    average, 100 * balanced.wins / SEEDS, 100 * balanced.losses / SEEDS,
  ]);
});

it("tek taktik değişikliği, berabere bitmeyen maçların en fazla %65'ini kazandırır", () => {
  const choices: Choices[] = [
    ...FORMATIONS.map((formation) => ({ formation })),
    { style: "attacking" }, { style: "defensive" },
    { pressing: "high" }, { pressing: "low" },
    { tempo: "high" }, { tempo: "low" },
    { defensiveLine: "high" }, { defensiveLine: "low" },
    { passing: "short" }, { passing: "long" },
  ];
  let maxWinRate = 0;
  for (const choice of choices) {
    for (const atHome of [true, false]) {
      const { wins, losses } = measure(choice, atHome);
      const winRate = wins / (wins + losses);
      expect(winRate, JSON.stringify({ choice, atHome })).toBeLessThanOrEqual(0.65);
      maxWinRate = Math.max(maxWinRate, winRate);
    }
  }
  report("beraberlik hariç en yüksek galibiyet yüzdesi", [100 * maxWinRate]);
});
