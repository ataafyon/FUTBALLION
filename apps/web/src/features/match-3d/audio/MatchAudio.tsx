"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { MatchScript, ScriptAction } from "@futballion/match-script";
import { planCommentary, type CommentaryCue } from "./commentary";
import { crowdLayer, crowdLevelAt } from "./crowd-mix";
import { createStadiumAudio } from "./stadium";
import { audioActionAt, soundEffects } from "./timing";

const storageKey = "futballion:match-audio";
// volume: tribün ve hakem; commentaryVolume: spiker (GEL-09: ayrı ses seviyeleri).
const defaults = { enabled: true, volume: 0.6, commentaryVolume: 0.8 };
const isVolume = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;

function subscribeToSettings(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function storedSettings() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function loadSettings(raw: string | null) {
  try {
    const saved = JSON.parse(raw ?? "null");
    const volume = isVolume(saved?.volume) ? saved.volume : defaults.volume;
    return {
      enabled: typeof saved?.enabled === "boolean" ? saved.enabled : defaults.enabled,
      volume,
      // Eski kayıtta spiker ayarı yok: tek ses seviyesinden devam et.
      commentaryVolume: isVolume(saved?.commentaryVolume) ? saved.commentaryVolume : isVolume(saved?.volume) ? volume : defaults.commentaryVolume,
    };
  } catch {
    return defaults;
  }
}

function turkishVoice() {
  return window.speechSynthesis?.getVoices().find((voice) => /^tr(?:[-_]|$)/i.test(voice.lang));
}

function stopSpeech(utterance: SpeechSynthesisUtterance | null) {
  if (utterance) window.speechSynthesis.cancel();
}

interface MatchAudioProps {
  script: MatchScript;
  elapsedMs: number;
  playing: boolean;
  /** Maçın önemi 0–1 (GEL-08 gelene kadar 0.5): tribün uğultusunu yükseltir. */
  importance?: number;
}

/** elapsedMs ve playing, saha ile aynı oynatıcı saatinden beslenir. */
export function MatchAudio({ script, elapsedMs, playing, importance = 0.5 }: MatchAudioProps) {
  const stored = useSyncExternalStore(subscribeToSettings, storedSettings, () => null);
  const [updatedSettings, setSettings] = useState<typeof defaults>();
  const settings = useMemo(() => updatedSettings ?? loadSettings(stored), [stored, updatedSettings]);
  const [unlocked, setUnlocked] = useState(false);
  const stadium = useRef<ReturnType<typeof createStadiumAudio> | null>(null);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  const speechPrimed = useRef(false);
  const clip = useRef<HTMLAudioElement | null>(null);
  const clipsFailed = useRef(false);
  const lastClips = useRef<Partial<Record<CommentaryCue, string>>>({});
  const lastCue = useRef<{ script: MatchScript; action: ScriptAction | undefined } | null>(null);
  const action = audioActionAt(script, elapsedMs);
  const crowdActive = playing && elapsedMs >= 0 && elapsedMs < script.durationMs;
  const crowdAudible = unlocked && settings.enabled && settings.volume > 0;
  const commentaryAudible = unlocked && settings.enabled && settings.commentaryVolume > 0;
  const audible = crowdAudible || commentaryAudible;
  // Tribün seviyesi seyirci animasyonuyla aynı eylem zamanlarından hesaplanır.
  const crowdLevel = crowdActive ? Math.round(crowdLevelAt(script, elapsedMs, importance) * 100) / 100 : 0;

  useEffect(() => {
    return () => {
      clip.current?.pause();
      clip.current = null;
      stopSpeech(speech.current);
      speech.current = null;
      speechPrimed.current = false;
      void stadium.current?.close().catch(() => {});
      stadium.current = null;
    };
  }, []);

  const unlock = useCallback((next: typeof defaults) => {
    if (!next.enabled || (next.volume === 0 && next.commentaryVolume === 0)) return;
    try {
      stadium.current ??= createStadiumAudio();
      void stadium.current.resume().catch(() => {});
    } catch {
      // Web Audio desteklenmese de spiker çalışabilir.
    }
    const voice = turkishVoice();
    if (!speechPrimed.current && voice && typeof SpeechSynthesisUtterance !== "undefined") {
      const primer = new SpeechSynthesisUtterance(" ");
      primer.voice = voice;
      primer.lang = voice.lang;
      primer.volume = 0;
      window.speechSynthesis.speak(primer);
      speechPrimed.current = true;
    }
    setUnlocked(true);
  }, []);

  useEffect(() => {
    const activate = () => unlock(settings);
    window.addEventListener("pointerup", activate);
    window.addEventListener("keydown", activate);
    window.addEventListener("click", activate);
    return () => {
      window.removeEventListener("pointerup", activate);
      window.removeEventListener("keydown", activate);
      window.removeEventListener("click", activate);
    };
  }, [settings, unlock]);

  useEffect(() => {
    stadium.current?.setVolume(crowdAudible ? settings.volume : 0);
    stadium.current?.setCrowdLevel(crowdAudible ? crowdLevel : 0);
  }, [crowdAudible, crowdLevel, settings.volume]);

  useEffect(() => {
    const previous = lastCue.current;
    const stopVoice = () => {
      clip.current?.pause();
      clip.current = null;
      stopSpeech(speech.current);
      speech.current = null;
    };
    if (!playing || !audible || !action || previous?.script !== script) {
      stopVoice();
      stadium.current?.stopEffects();
    }
    if (!playing) return;
    if (previous && previous.script === script && previous.action === action) return;
    lastCue.current = { script, action };
    if (!audible || !action) return;

    if (crowdAudible) {
      for (const effect of soundEffects(action.kind)) stadium.current?.play(effect);
      const reaction = crowdLayer(action);
      if (reaction) stadium.current?.layer(reaction.layer, reaction.strength);
    }

    stopVoice();
    const speak = (text: string) => {
      const voice = turkishVoice();
      if (!voice || typeof SpeechSynthesisUtterance === "undefined") return;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.volume = settings.commentaryVolume;
      utterance.onend = utterance.onerror = () => {
        if (speech.current === utterance) speech.current = null;
      };
      speech.current = utterance;
      window.speechSynthesis.speak(utterance);
    };
    // Ses kapalıyken plan boş döner: hiçbir kesit dosyası indirilmez.
    const plan = planCommentary({
      audible: commentaryAudible, action, seed: script.matchId, previous: lastClips.current, clipsFailed: clipsFailed.current,
    });
    if (!plan) return;
    if (plan.type === "speech") {
      speak(plan.text);
      return;
    }
    lastClips.current = { ...lastClips.current, [plan.cue]: plan.file };
    // Kesit yalnızca çalınacağı an yüklenir. Yüklenemezse konuşma sentezine dön.
    const audio = new Audio(plan.url);
    audio.volume = settings.commentaryVolume;
    const fallback = () => {
      if (clip.current !== audio) return;
      clipsFailed.current = true;
      clip.current = null;
      speak(action.commentary);
    };
    audio.onerror = fallback;
    clip.current = audio;
    void audio.play().catch(fallback);
  }, [action, audible, commentaryAudible, crowdAudible, playing, script, settings.commentaryVolume]);

  function saveSettings(next: typeof defaults) {
    setSettings(next);
    if (!audible) unlock(next);
    // Web Speech API konuşma başladıktan sonra ses düzeyini değiştiremez.
    if (next.commentaryVolume !== settings.commentaryVolume) {
      if (clip.current) clip.current.volume = next.commentaryVolume;
      stopSpeech(speech.current);
      speech.current = null;
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Depolama kapalıysa ayar bu oturumda geçerli kalır.
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-brand-deep p-3 font-display text-brand-silver">
      <button
        type="button"
        aria-pressed={settings.enabled}
        className="min-h-11 rounded-md bg-brand-charcoal px-3 text-brand-lime"
        onClick={() => saveSettings({ ...settings, enabled: !settings.enabled })}
      >
        Maç sesi {settings.enabled ? "açık" : "kapalı"}
      </button>
      <label className="flex min-h-11 items-center gap-2">
        Tribün
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(settings.volume * 100)}
          onChange={(event) => saveSettings({ ...settings, volume: event.currentTarget.valueAsNumber / 100 })}
        />
      </label>
      <label className="flex min-h-11 items-center gap-2">
        Spiker
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(settings.commentaryVolume * 100)}
          onChange={(event) => saveSettings({ ...settings, commentaryVolume: event.currentTarget.valueAsNumber / 100 })}
        />
      </label>
    </div>
  );
}
