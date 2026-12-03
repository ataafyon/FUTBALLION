// Tribün ve hakem sesleri — tamamı tarayıcıda üretilir (ses dosyası indirilmez).
// GEL-09 (#312): skora/öneme göre değişen uğultu, atakta "uuu", kaçan pozisyonda "ooo", gol patlaması, gerçekçi düdük.
import type { CrowdLayer } from "./crowd-mix";

export type StadiumEffect = "whistle" | "whistle-half" | "whistle-end" | "kick";

export function createStadiumAudio() {
  const context = new AudioContext();
  const output = context.createGain();
  output.gain.value = 0;
  output.connect(context.destination);

  const noise = context.createBuffer(1, 2 * context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function noiseThrough(frequency: number, q = 0.65) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = q;
    source.connect(filter);
    return { source, filter };
  }

  // Taban uğultu: iki bant (gövde + kalabalık "hışırtısı"), seviye maç durumuna göre değişir.
  const crowdGain = context.createGain();
  crowdGain.gain.value = 0;
  crowdGain.connect(output);
  for (const [frequency, gain] of [[480, 1], [1300, 0.35]] as const) {
    const band = noiseThrough(frequency);
    const level = context.createGain();
    level.gain.value = gain;
    band.filter.connect(level).connect(crowdGain);
    band.source.start();
  }

  let effects = context.createGain();
  effects.connect(output);

  function envelope(start: number, attack: number, hold: number, release: number, peak: number) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + attack);
    gain.gain.setValueAtTime(peak, start + attack + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + release);
    gain.connect(effects);
    return { gain, end: start + attack + hold + release };
  }

  /** Bezelyeli hakem düdüğü: ~2.9 kHz ton, bezelyenin titreşimi (~30 Hz) ve biraz hava sesi. */
  function blow(start: number, length: number) {
    const { gain, end } = envelope(start, 0.015, length, 0.06, 0.06);
    const tone = context.createOscillator();
    tone.frequency.value = 2900;
    const trill = context.createOscillator();
    trill.frequency.value = 30;
    const depth = context.createGain();
    depth.gain.value = 140;
    trill.connect(depth).connect(tone.frequency);
    tone.connect(gain);
    const air = noiseThrough(3200, 4);
    const airLevel = context.createGain();
    airLevel.gain.value = 0.35;
    air.filter.connect(airLevel).connect(gain);
    for (const node of [tone, trill, air.source]) {
      node.start(start);
      node.stop(end);
    }
  }

  function play(effect: StadiumEffect) {
    const now = context.currentTime;
    if (effect === "kick") {
      const { gain, end } = envelope(now, 0.008, 0, 0.12, 0.22);
      const { source, filter } = noiseThrough(110);
      filter.connect(gain);
      source.start(now);
      source.stop(end);
      return;
    }
    // Faul: tek kısa düdük. Devre: iki düdük. Maç sonu: üç düdük, sonuncusu uzun.
    const pattern = effect === "whistle" ? [0.25] : effect === "whistle-half" ? [0.25, 0.6] : [0.3, 0.3, 1.0];
    let at = now;
    for (const length of pattern) {
      blow(at, length);
      at += length + 0.2;
    }
  }

  /** Tribün katmanı. "uuu": yükselen, "ooo": düşen ünlü sesi; "roar": gol patlaması. */
  function layer(kind: CrowdLayer, strength: number) {
    const now = context.currentTime;
    const shape = {
      roar: { from: 700, to: 950, attack: 0.15, hold: 1.6, release: 1.3, peak: 0.75 },
      swell: { from: 330, to: 560, attack: 0.9, hold: 0.25, release: 0.5, peak: 0.28 },
      groan: { from: 520, to: 300, attack: 0.08, hold: 0.45, release: 0.6, peak: 0.32 },
    }[kind];
    const { gain, end } = envelope(now, shape.attack, shape.hold, shape.release, shape.peak * strength);
    // İki formant: kalabalığın "u/o" ünlüsünü taklit eder.
    for (const ratio of [1, 2.4]) {
      const { source, filter } = noiseThrough(shape.from * ratio, 3);
      filter.frequency.setValueAtTime(shape.from * ratio, now);
      filter.frequency.linearRampToValueAtTime(shape.to * ratio, now + shape.attack + shape.hold);
      const level = context.createGain();
      level.gain.value = ratio === 1 ? 1 : 0.4;
      filter.connect(level).connect(gain);
      source.start(now);
      source.stop(end);
    }
  }

  return {
    resume: () => context.resume(),
    setVolume: (volume: number) => {
      output.gain.setTargetAtTime(volume, context.currentTime, 0.015);
    },
    /** Uğultu seviyesi (0 = sessiz). Gol anında yükselir, sakinlikte tabana iner. */
    setCrowdLevel: (level: number) => {
      crowdGain.gain.setTargetAtTime(Math.max(0, level), context.currentTime, 0.25);
    },
    play,
    layer,
    stopEffects: () => {
      effects.disconnect();
      effects = context.createGain();
      effects.connect(output);
    },
    close: () => context.close(),
  };
}
