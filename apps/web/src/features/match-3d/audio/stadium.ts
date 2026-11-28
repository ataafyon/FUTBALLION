export function createStadiumAudio() {
  const context = new AudioContext();
  const output = context.createGain();
  output.gain.value = 0;
  output.connect(context.destination);

  const noise = context.createBuffer(1, 2 * context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function noiseThrough(frequency: number) {
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 0.65;
    source.connect(filter);
    return { source, filter };
  }

  const crowd = noiseThrough(480);
  const crowdGain = context.createGain();
  crowdGain.gain.value = 0;
  crowd.filter.connect(crowdGain).connect(output);
  crowd.source.loop = true;
  crowd.source.start();

  let effects = context.createGain();
  effects.connect(output);

  function play(effect: "cheer" | "whistle" | "kick") {
    const now = context.currentTime;
    const envelope = context.createGain();
    envelope.connect(effects);
    const attack = effect === "cheer" ? 0.18 : 0.012;
    const duration = effect === "cheer" ? 1.8 : effect === "whistle" ? 0.24 : 0.13;
    const peak = effect === "cheer" ? 0.75 : effect === "whistle" ? 0.055 : 0.22;
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(peak, now + attack);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);

    if (effect === "whistle") {
      const tone = context.createOscillator();
      tone.frequency.setValueAtTime(2400, now);
      tone.frequency.linearRampToValueAtTime(2750, now + attack);
      tone.frequency.linearRampToValueAtTime(2200, now + duration);
      tone.connect(envelope);
      tone.start(now);
      tone.stop(now + duration);
    } else {
      const { source, filter } = noiseThrough(effect === "cheer" ? 820 : 110);
      filter.connect(envelope);
      source.start(now);
      source.stop(now + duration);
    }
  }

  return {
    resume: () => context.resume(),
    setVolume: (volume: number) => {
      output.gain.setTargetAtTime(volume, context.currentTime, 0.015);
    },
    setCrowd: (active: boolean) => {
      crowdGain.gain.setTargetAtTime(active ? 0.19 : 0, context.currentTime, 0.04);
    },
    play,
    stopEffects: () => {
      effects.disconnect();
      effects = context.createGain();
      effects.connect(output);
    },
    close: () => context.close(),
  };
}
