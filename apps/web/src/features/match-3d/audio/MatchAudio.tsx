"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { MatchScript, ScriptAction } from "@futballion/match-script";
import { createStadiumAudio } from "./stadium";
import { audioActionAt, soundEffects } from "./timing";

const storageKey = "futballion:match-audio";
const defaults = { enabled: true, volume: 0.6 };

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
    return {
      enabled: typeof saved?.enabled === "boolean" ? saved.enabled : defaults.enabled,
      volume: typeof saved?.volume === "number" && saved.volume >= 0 && saved.volume <= 1
        ? saved.volume : defaults.volume,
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
}

/** elapsedMs ve playing, saha ile aynı oynatıcı saatinden beslenir. */
export function MatchAudio({ script, elapsedMs, playing }: MatchAudioProps) {
  const stored = useSyncExternalStore(subscribeToSettings, storedSettings, () => null);
  const [updatedSettings, setSettings] = useState<typeof defaults>();
  const settings = useMemo(() => updatedSettings ?? loadSettings(stored), [stored, updatedSettings]);
  const [unlocked, setUnlocked] = useState(false);
  const stadium = useRef<ReturnType<typeof createStadiumAudio> | null>(null);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  const speechPrimed = useRef(false);
  const lastCue = useRef<{ script: MatchScript; action: ScriptAction | undefined } | null>(null);
  const action = audioActionAt(script, elapsedMs);
  const crowdActive = playing && elapsedMs >= 0 && elapsedMs < script.durationMs;
  const audible = unlocked && settings.enabled && settings.volume > 0;

  useEffect(() => {
    return () => {
      stopSpeech(speech.current);
      speech.current = null;
      speechPrimed.current = false;
      void stadium.current?.close().catch(() => {});
      stadium.current = null;
    };
  }, []);

  const unlock = useCallback((next: typeof defaults) => {
    if (!next.enabled || next.volume === 0) return;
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
    const activate = () => unlock({ enabled: settings.enabled, volume: settings.volume });
    window.addEventListener("pointerup", activate);
    window.addEventListener("keydown", activate);
    window.addEventListener("click", activate);
    return () => {
      window.removeEventListener("pointerup", activate);
      window.removeEventListener("keydown", activate);
      window.removeEventListener("click", activate);
    };
  }, [settings.enabled, settings.volume, unlock]);

  useEffect(() => {
    stadium.current?.setVolume(audible ? settings.volume : 0);
    stadium.current?.setCrowd(audible && crowdActive);
  }, [audible, crowdActive, settings.volume]);

  useEffect(() => {
    const previous = lastCue.current;
    if (!playing || !audible || !action || previous?.script !== script) {
      stopSpeech(speech.current);
      speech.current = null;
      stadium.current?.stopEffects();
    }
    if (!playing) return;
    if (previous && previous.script === script && previous.action === action) return;
    lastCue.current = { script, action };
    if (!audible || !action) return;

    for (const effect of soundEffects(action.kind)) stadium.current?.play(effect);

    stopSpeech(speech.current);
    speech.current = null;
    const voice = turkishVoice();
    if (!voice || typeof SpeechSynthesisUtterance === "undefined") return;
    const utterance = new SpeechSynthesisUtterance(action.commentary);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.volume = settings.volume;
    utterance.onend = utterance.onerror = () => {
      if (speech.current === utterance) speech.current = null;
    };
    speech.current = utterance;
    window.speechSynthesis.speak(utterance);
  }, [action, audible, playing, script, settings.volume]);

  function saveSettings(next: typeof defaults) {
    setSettings(next);
    if (!audible) unlock(next);
    // Web Speech API konuşma başladıktan sonra ses düzeyini değiştiremez.
    if (next.volume !== settings.volume) {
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
        Ses seviyesi
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(settings.volume * 100)}
          onChange={(event) => saveSettings({ ...settings, volume: event.currentTarget.valueAsNumber / 100 })}
        />
      </label>
    </div>
  );
}
