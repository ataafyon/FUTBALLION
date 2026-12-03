import type { MatchScript, ScriptAction, Side } from "@futballion/match-script";
import { LIVE_TEMPLATES, SITUATION_TEMPLATES } from "./live-templates";
import { createRng } from "./rng";

/** Aynı havuzdan son kaç cümle tekrar seçilmez. */
const RECENT_WINDOW = 4;
/** Ek bağlam cümlesi için konuşma hızı (kelime/saniye). Sesli anlatım bir sonraki eylemde kesilir. */
const WORDS_PER_SECOND = 2.6;

type Score = ScriptAction["score"];

function minuteLabel(minute: number, extraTime: boolean): string {
  return minute > (extraTime ? 120 : 90) ? `90+${minute - 90}'` : `${minute}'`;
}

function words(text: string): number {
  return text.trim().split(/\s+/u).length;
}

function count(map: Map<string, number>, key: string): number {
  const next = (map.get(key) ?? 0) + 1;
  map.set(key, next);
  return next;
}

/**
 * Senaryodaki önemli anların spiker cümlelerini yazar.
 * - Seed ile belirlenimli (aynı senaryo + seed → aynı cümleler).
 * - Geniş şablon havuzu; aynı havuzun son 4 cümlesi ve bir önceki cümle tekrar seçilmez.
 * - Aktör varsa cümlede adı geçer (ad cümlede yalın hâlde, Türkçe ek sorunu yok).
 * - Maçın gidişatını izler: ikinci gol, hat-trick, eşitlik, geri dönüş, ikinci sarı, 10 kişi kalma,
 *   tekrarlanan faul, kaleci kurtarışları, korner ve şut sayıları; devre ve maç sonu özeti.
 * - Ek bilgi cümleleri yalnızca eylemin süresine sığıyorsa eklenir. Yalnızca olgular, tahmin ve öneri yok.
 * - Kale vuruşu, taç ve kalecinin oyunu başlatması kendi cümleleriyle anlatılır.
 * - Gol: "GOOOL! 23' Yılmaz! Skor 2-1 oldu."; golün hikâyesi ardından gelen sevinçte anlatılır.
 * Sakin eylemler değişmez (spiker sessiz kalır).
 */
export function narrateScript<T extends MatchScript>(script: T, seed: number): T {
  const rng = createRng(seed ^ 0x6e617272);
  const players = new Map(script.players.map((player) => [player.id, player]));
  const recent = new Map<string, number[]>();
  const stats = {
    goals: new Map<string, number>(),
    shots: new Map<string, number>(),
    teamShots: new Map<string, number>(),
    saves: new Map<string, number>(),
    fouls: new Map<string, number>(),
    teamFouls: new Map<string, number>(),
    yellows: new Map<string, number>(),
    teamYellows: new Map<string, number>(),
    teamReds: new Map<string, number>(),
    corners: new Map<string, number>(),
    subs: new Map<string, number>(),
  };
  const scorers: { side: Side; name: string }[] = [];
  const trailed = new Set<Side>();
  let previous = "";
  let previousKind: ScriptAction["kind"] | undefined;
  let before: Score = { home: 0, away: 0 };
  let goalStory: string[] = [];
  let lastScorer = "";
  let shootout: Score | undefined;
  let extraTime = false;

  const teamName = (side: Side | null) => side ? script[side].name : "";
  const leadFor = (score: Score, side: Side) => side === "home" ? score.home - score.away : score.away - score.home;

  function fill(template: string, player: string, target: string): string {
    return template.replace(/\$/g, player).replace(/%/g, target);
  }

  function pick(key: string, templates: readonly string[], player: string, target: string): string {
    const all = templates.map((text, index) => ({ text, index }))
      .filter(({ text }) => !text.includes("%") || target);
    const named = all.filter(({ text }) => text.includes("$") === Boolean(player));
    const pool = named.length ? named : all;
    const used = recent.get(key) ?? [];
    // Havuz küçükse pencere daralır; yoksa hiç taze seçenek kalmaz ve aynı cümle döner.
    const window = used.slice(-Math.min(RECENT_WINDOW, pool.length - 1));
    const fresh = pool.filter(({ index, text }) => !window.includes(index) && fill(text, player, target) !== previous);
    const notPrevious = pool.filter(({ text }) => fill(text, player, target) !== previous);
    const options = fresh.length ? fresh : notPrevious.length ? notPrevious : pool;
    const choice = options[Math.floor(rng() * options.length)]!;
    recent.set(key, [...used, choice.index].slice(-RECENT_WINDOW));
    return fill(choice.text, player, target);
  }

  function oneOf(options: readonly string[]): string | undefined {
    return options.length ? options[Math.floor(rng() * options.length)] : undefined;
  }

  function fullTimeSummary(score: Score): string {
    const { home, away } = script;
    const result = score.home === score.away
      ? score.home === 0 ? oneOf(["Gol sesi çıkmadı, 0-0!", "Maç golsüz bitti, 0-0!"])!
        : oneOf([`Puanlar paylaşıldı, ${score.home}-${score.away}!`, `Maç ${score.home}-${score.away} berabere bitti!`])!
      : score.home > score.away
        ? oneOf([`${home.name} sahadan ${score.home}-${score.away} galip ayrılıyor!`, `Kazanan ${home.name}, skor ${score.home}-${score.away}!`])!
        : oneOf([`${away.name} deplasmanda ${score.away}-${score.home} kazandı!`, `Kazanan ${away.name}, skor ${score.home}-${score.away}!`])!;
    const goalList = (side: Side) => {
      const tally = new Map<string, number>();
      for (const scorer of scorers) if (scorer.side === side) tally.set(scorer.name, (tally.get(scorer.name) ?? 0) + 1);
      return [...tally].map(([name, goals]) => goals > 1 ? `${name} ${goals}` : name).join(", ");
    };
    const goals = (["home", "away"] as const).filter((side) => goalList(side))
      .map((side) => `${script[side].name} golleri: ${goalList(side)}.`);
    const shots = `Şutlar: ${home.name} ${stats.teamShots.get("home") ?? 0}, ${away.name} ${stats.teamShots.get("away") ?? 0}.`;
    return [result, ...goals, shots].join(" ");
  }

  const actions = script.actions.map((action) => {
    const scoreBefore = before;
    before = action.score;
    if (!action.highlight) return action;

    const actor = action.actor ? players.get(action.actor) : undefined;
    const player = actor?.name.trim() ?? "";
    const target = action.target ? players.get(action.target)?.name.trim() ?? "" : "";
    const side = action.side ?? actor?.side ?? null;
    const team = teamName(side);
    const lead = side ? leadFor(action.score, side) : 0;
    const extras: string[] = [];
    let special: string[] = [];
    let line: string | undefined;

    switch (action.kind) {
      case "goal": {
        const changed = action.score.home !== scoreBefore.home || action.score.away !== scoreBefore.away;
        line = `GOOOL! ${minuteLabel(action.minute, extraTime)}${player ? ` ${player}!` : ""}`
          + (changed ? ` Skor ${action.score.home}-${action.score.away} oldu.` : "");
        const goals = action.actor ? count(stats.goals, action.actor) : 0;
        if (side && player) scorers.push({ side, name: player });
        lastScorer = player;
        const previousLead = side ? leadFor(scoreBefore, side) : 0;
        const story: string[] = [];
        if (goals === 3) story.push("Hat-trick! $ üçüncü golünü attı!");
        else if (goals === 2) story.push("$ maçtaki ikinci golünü attı!", "$ bugün ikinci kez ağları buldu!");
        if (side && lead > 0 && previousLead <= 0 && trailed.has(side)) story.push(`Geri dönüş! ${team} öne geçti!`, "$ geri dönüşü tamamladı!");
        else if (side && lead > 0 && previousLead === 0) story.push(`$ takımını öne geçirdi!`, `${team} öne geçti!`);
        else if (side && lead === 0 && previousLead < 0) story.push("$ beraberliği getirdi!", "Skor yeniden eşit!");
        else if (side && lead >= 2) story.push(`Fark ${lead} oldu!`, `${team} farkı ${lead} yaptı!`);
        else if (side && lead === -1) story.push("$ farkı bire indirdi!", "Fark bire indi!");
        if (action.minute <= 5) story.push("Erken gol!", "Maçın hemen başında gol!");
        if (action.minute >= 88) story.push("Son dakikalarda gol!", "Son anlarda gol geldi!");
        goalStory = story;
        break;
      }
      case "celebration": {
        // Golün hikâyesi sevinç cümlesinin ardına eklenir; skor yer kalırsa en sona.
        const scorer = lastScorer || player;
        const story = oneOf(goalStory.filter((text) => scorer || !text.includes("$")).map((text) => fill(text, scorer, "")));
        const scoreLine = `Skor ${script.home.name} ${action.score.home}-${action.score.away} ${script.away.name}.`;
        extras.push(story ? `${story} ${scoreLine}` : scoreLine);
        if (story) extras.push(story);
        goalStory = [];
        break;
      }
      case "kickoff":
        if (previousKind === "half_time") line = pick("second_half", SITUATION_TEMPLATES.second_half, player, target);
        else if (previousKind === "celebration") extras.push(`${team} santrayı yapıyor, skor ${action.score.home}-${action.score.away}.`);
        break;
      case "shot":
      case "header": {
        const shots = action.actor ? count(stats.shots, action.actor) : 0;
        const teamShots = side ? count(stats.teamShots, side) : 0;
        if (shots >= 2) extras.push(`Bu, ${player} için maçtaki ${shots}. şut.`);
        if (teamShots >= 3) extras.push(`${team} maçta ${teamShots}. kez kaleyi yokluyor.`);
        if (action.minute >= 75 && lead === -1) extras.push(`${team} beraberlik golünü arıyor.`);
        if (action.minute >= 75 && lead === 0) extras.push("Skor hâlâ eşit.");
        break;
      }
      case "penalty":
        if (side) count(stats.teamShots, side);
        break;
      case "save": {
        const saves = action.actor ? count(stats.saves, action.actor) : 0;
        if (saves >= 2) {
          special = ["$ yine kurtardı!", "$ bugün geçit vermiyor!", "$ yine yerinde!"];
          extras.push(`Bu, ${player} için ${saves}. kurtarış.`);
        }
        break;
      }
      case "foul": {
        const fouls = action.actor ? count(stats.fouls, action.actor) : 0;
        const teamFouls = side ? count(stats.teamFouls, side) : 0;
        if (fouls >= 2) special = ["$ yine faul yaptı!", "$ bir kez daha faul yaptı!", "$ yine kural dışı girdi!"];
        if (teamFouls >= 3) extras.push(`Bu, ${team} için ${teamFouls}. faul.`);
        break;
      }
      case "yellow_card": {
        if (action.actor) count(stats.yellows, action.actor);
        const yellows = side ? count(stats.teamYellows, side) : 0;
        if (yellows >= 2) extras.push(`${team} maçta ${yellows}. sarı kartını gördü.`);
        break;
      }
      case "red_card": {
        if (action.actor && (stats.yellows.get(action.actor) ?? 0) >= 2) {
          special = ["İkinci sarıdan kırmızı! $ oyun dışı!", "$ ikinci sarıyı gördü, kırmızı kart!"];
        }
        const reds = side ? count(stats.teamReds, side) : 0;
        if (side) extras.push(`${team} ${11 - reds} kişi kaldı.`);
        break;
      }
      case "corner": {
        const corners = side ? count(stats.corners, side) : 0;
        if (corners >= 2) extras.push(`Bu, ${team} için ${corners}. korner.`);
        break;
      }
      case "substitution": {
        const subs = side ? count(stats.subs, side) : 0;
        if (side) extras.push(`${team} ${subs}. değişikliğini yaptı.`);
        break;
      }
      case "free_kick":
        if (actor?.role === "GK") line = pick("goal_kick", SITUATION_TEMPLATES.goal_kick, player, target);
        break;
      case "pass":
      case "long_ball": {
        const from = action.ball?.from;
        const to = action.ball?.to;
        if (action.setPiecePositions && from && (from.y === 0 || from.y === 68)) {
          line = pick("throw_in", SITUATION_TEMPLATES.throw_in, player, target);
        } else if (action.kind === "long_ball" && !action.target && to && (to.y < 0 || to.y > 68)) {
          line = pick("out_for_throw", SITUATION_TEMPLATES.out_for_throw, player, target);
        } else if (actor?.role === "GK" && previousKind === "save") {
          line = action.kind === "long_ball"
            ? pick("keeper_volley", SITUATION_TEMPLATES.keeper_volley, player, target)
            : pick("keeper_distribution", SITUATION_TEMPLATES.keeper_distribution, player, target);
        }
        break;
      }
      case "half_time": {
        const { home, away } = action.score;
        line = oneOf([`İlk yarı ${home}-${away} bitti!`, `Devre arası, skor ${home}-${away}.`, `İlk yarı sona erdi: ${home}-${away}.`]);
        extras.push(`Şutlar: ${stats.teamShots.get("home") ?? 0}-${stats.teamShots.get("away") ?? 0}.`);
        break;
      }
      case "extra_time":
        extraTime = true;
        line = "Normal süre berabere bitti. Uzatma başladı!";
        break;
      case "shootout_start":
      case "shootout_kick":
        line = action.commentary;
        break;
      case "shootout_result":
        if (action.shootout) {
          shootout = action.shootout;
          const { playerName, scored, home, away } = action.shootout;
          line = playerName + (scored ? " golü attı!" : " kaçırdı!") + " Penaltılarda " + home + "–" + away + ".";
        }
        break;
      case "full_time":
        if (shootout) {
          const winner = shootout.home > shootout.away ? script.home.name : script.away.name;
          line = winner + ", penaltılarda kazandı! " + shootout.home + "–" + shootout.away + ".";
        } else {
          line = (extraTime ? "Uzatma sona erdi. " : "") + fullTimeSummary(action.score);
        }
        break;
    }

    // Akış sırasında ara ara dakika ve skor bilgisi.
    if (["pass", "long_ball", "dribble", "interception", "tackle"].includes(action.kind) && side && !line) {
      if (action.minute >= 85) extras.push("Son dakikalara girildi.");
      else if (action.minute >= 40 && action.minute <= 45) extras.push("İlk yarının sonuna yaklaşılıyor.");
      if (lead > 0) extras.push(`${team} skorda önde.`);
      else if (lead < 0) extras.push(`${team} skorda geride.`);
      else extras.push(`${action.minute}. dakika, skor ${action.score.home}-${action.score.away}.`);
    }

    const named = special.filter((text) => text.includes("$") === Boolean(player) || !text.includes("$"));
    if (!line && named.length && rng() < 0.7) line = pick(`${action.kind}:special`, named, player, target);
    line ??= pick(action.kind, LIVE_TEMPLATES[action.kind], player, target);

    // Bağlam cümlesi: süreye sığıyorsa ve uygun düşüyorsa (sevinç ve özetlerde her zaman).
    const budget = Math.max(3, Math.floor(action.duration / 1000 * WORDS_PER_SECOND));
    const always = action.kind === "celebration" || action.kind === "red_card" || action.kind === "substitution"
      || action.kind === "half_time" || (action.kind === "kickoff" && previousKind === "celebration");
    const fitting = extras.filter((extra) => words(line!) + words(extra) <= budget);
    // Sevinçte en zengin (ilk) bağlam seçilir; diğerlerinde sığanlardan biri.
    const extra = !fitting.length || !(always || rng() < 0.35) ? undefined
      : action.kind === "celebration" ? fitting[0] : fitting[Math.floor(rng() * fitting.length)];
    if (extra) line = `${line} ${extra}`;

    if (line === previous) line = `${line} ${minuteLabel(action.minute, extraTime)}`;
    previous = line;
    previousKind = action.kind;
    for (const team of ["home", "away"] as const) {
      const teamLead = leadFor(action.score, team);
      if (teamLead < 0) trailed.add(team);
      if (teamLead > 0) trailed.delete(team);
    }
    return line === action.commentary ? action : { ...action, commentary: line };
  });

  return { ...script, actions };
}
