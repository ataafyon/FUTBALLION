import type { MatchScript, PitchPoint, Role, ScriptAction, ScriptPlayer, Side } from "./types";

// Elle yazılmış küçük örnek senaryo: diğer kartlar (3D sahne, animasyon, oynatıcı) motor bağlantısını
// beklemeden bununla geliştirip test edebilir. Gerçek senaryoyu `buildScript` (ayrı kart) üretecek.

const FORMATION_442: { role: Role; at: PitchPoint }[] = [
  { role: "GK", at: { x: 5, y: 34 } },
  { role: "DF", at: { x: 20, y: 10 } },
  { role: "DF", at: { x: 18, y: 26 } },
  { role: "DF", at: { x: 18, y: 42 } },
  { role: "DF", at: { x: 20, y: 58 } },
  { role: "MF", at: { x: 38, y: 10 } },
  { role: "MF", at: { x: 36, y: 27 } },
  { role: "MF", at: { x: 36, y: 41 } },
  { role: "MF", at: { x: 38, y: 58 } },
  { role: "FW", at: { x: 50, y: 28 } },
  { role: "FW", at: { x: 50, y: 40 } },
];

const HOME_NAMES = ["Kaya", "Demir", "Aslan", "Yıldız", "Şahin", "Kurt", "Çelik", "Arslan", "Doğan", "Polat", "Erdem"];
const AWAY_NAMES = ["Aydın", "Koç", "Özkan", "Tekin", "Bulut", "Güneş", "Kılıç", "Acar", "Sarı", "Uçar", "Ekinci"];

function team(side: Side, names: string[]): ScriptPlayer[] {
  return FORMATION_442.map(({ role, at }, i) => ({
    id: `${side}-${i + 1}`,
    side,
    number: i + 1,
    name: names[i] ?? `Oyuncu ${i + 1}`,
    role,
    home: side === "home" ? at : { x: 105 - at.x, y: 68 - at.y },
  }));
}

const P = (x: number, y: number): PitchPoint => ({ x, y });

let clock = 0;
let n = 0;
let score = { home: 0, away: 0 };
function act(a: Omit<ScriptAction, "id" | "t" | "score" | "highlight">, gap = 400): ScriptAction {
  const action: ScriptAction = { ...a, highlight: true, id: `a${++n}`, t: clock, score: { ...score } };
  clock += a.duration + gap;
  return action;
}

const actions: ScriptAction[] = [
  act({ minute: 1, kind: "kickoff", side: "home", actor: "home-10", target: "home-7", duration: 1200,
    ball: { from: P(52.5, 34), to: P(45, 30), height: 0 }, commentary: "Hakemin düdüğüyle maç başladı!" }),
  act({ minute: 2, kind: "pass", side: "home", actor: "home-7", target: "home-6", duration: 1400,
    ball: { from: P(45, 30), to: P(55, 12), height: 0 }, commentary: "Çelik kanada açıyor, Kurt'a güzel bir pas." }),
  act({ minute: 3, kind: "dribble", side: "home", actor: "home-6", duration: 2000,
    ball: { from: P(55, 12), to: P(80, 10), height: 0 }, commentary: "Kurt topu sürüyor, sağ kanattan ilerliyor!" }),
  act({ minute: 3, kind: "long_ball", side: "home", actor: "home-6", target: "home-10", duration: 1500,
    ball: { from: P(80, 10), to: P(94, 31), height: 4 }, commentary: "Ve ortayı yapıyor, ceza sahasına!" }),
  act({ minute: 3, kind: "header", side: "home", actor: "home-10", duration: 900,
    ball: { from: P(94, 31), to: P(104, 32), height: 1.5 }, commentary: "Polat kafayı vuruyor!" }, 0),
  act({ minute: 3, kind: "goal", side: "home", actor: "home-10", duration: 1200,
    ball: { from: P(104, 32), to: P(105.5, 33), height: 0.8 }, commentary: "GOOOL! Polat kafayla ağları sarstı!" }, 0),
];
score = { home: 1, away: 0 };
actions[actions.length - 1]!.score = { ...score };
actions.push(
  act({ minute: 3, kind: "celebration", side: "home", actor: "home-10", duration: 3000,
    commentary: "Polat köşe bayrağına koşuyor, takım arkadaşları üstüne atlıyor!" }),
  act({ minute: 4, kind: "kickoff", side: "away", actor: "away-10", target: "away-7", duration: 1200,
    ball: { from: P(52.5, 34), to: P(60, 38), height: 0 }, commentary: "Rakip santrayı yaptı." }),
  act({ minute: 5, kind: "tackle", side: "home", actor: "home-7", target: "away-7", duration: 1000,
    ball: { from: P(60, 38), to: P(57, 36), height: 0 }, commentary: "Çelik araya girdi, topu kaptı!" }),
  act({ minute: 6, kind: "foul", side: "away", actor: "away-8", target: "home-7", duration: 1200,
    commentary: "Acar arkadan kaydı, Çelik yerde! Faul." }),
  act({ minute: 6, kind: "yellow_card", side: "away", actor: "away-8", duration: 1800,
    commentary: "Hakem cebine gidiyor... Acar'a sarı kart!" }),
  act({ minute: 7, kind: "free_kick", side: "home", actor: "home-8", duration: 1300,
    ball: { from: P(78, 30), to: P(103, 36), height: 2.5 }, commentary: "Arslan serbest vuruşu doğrudan kaleye gönderiyor!" }, 0),
  act({ minute: 7, kind: "save", side: "away", actor: "away-1", duration: 1200,
    ball: { from: P(103, 36), to: P(100, 40), height: 1 }, commentary: "Aydın uzandı, müthiş kurtarış!" }),
  act({ minute: 8, kind: "corner", side: "home", actor: "home-9", duration: 1500,
    ball: { from: P(105, 68), to: P(97, 36), height: 4 }, commentary: "Korner atışı, Doğan topu ceza sahasına asıyor." }, 0),
  act({ minute: 8, kind: "header", side: "away", actor: "away-3", duration: 900,
    ball: { from: P(97, 36), to: P(80, 40), height: 2 }, commentary: "Özkan kafayla uzaklaştırdı." }),
  act({ minute: 9, kind: "shot", side: "away", actor: "away-11", duration: 1000,
    ball: { from: P(30, 30), to: P(-0.5, 28), height: 1.2 }, commentary: "Ekinci uzaktan sert vurdu!" }, 0),
  act({ minute: 9, kind: "miss", side: "away", actor: "away-11", duration: 1000,
    commentary: "Top az farkla auta çıktı." }),
  act({ minute: 45, kind: "half_time", side: null, duration: 2000, commentary: "İlk yarı sona erdi. Ev sahibi 1-0 önde." }),
);

export const DEMO_SCRIPT: MatchScript = {
  matchId: "demo",
  home: { name: "Yıldızspor", shortName: "YLD", primaryColor: "#a6ff4d", secondaryColor: "#0b3d2e" },
  away: { name: "Karakartal", shortName: "KRK", primaryColor: "#e8eef3", secondaryColor: "#0e0f14" },
  players: [...team("home", HOME_NAMES), ...team("away", AWAY_NAMES)],
  actions,
  durationMs: clock,
};
