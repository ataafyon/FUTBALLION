"use client";

import type { MatchScript } from "@futballion/match-script";
import { useEffect, useMemo, useRef, useState } from "react";
import { MatchPitch } from "@/features/live-match/MatchPitch";
import MatchScene3D from "@/features/live-match/MatchScene3D";
import { matchFrame } from "@/features/live-match/lib/clock";
import { CameraModeSelector } from "@/features/match-3d/camera";
import type { CameraMode } from "@/features/match-3d/camera/camera-path";
import { QualitySettings } from "@/features/match-3d/quality/QualitySettings";
import type { QualityPreference } from "@/features/match-3d/quality/quality";
import { stadiumConfigFor, stadiumVariants, type StadiumConfig, type StadiumVariant } from "@/features/match-3d/stadium/config";
import { scoreboardText } from "@/features/match-3d/stadium/scoreboard/text";

const lights = { day: "Gündüz", evening: "Akşam", night: "Gece" };
const densities = { empty: "Boş", sparse: "Az", medium: "Orta", high: "Yüksek", full: "Tam dolu" };
const patterns = {
  vertical: "Boyuna", horizontal: "Enine", checker: "Kareli", diagonal: "Çapraz",
  circular: "Dairesel", "center-ring": "Orta daire halkaları",
};

function Setting<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: Record<T, string>; onChange: (value: T) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      {label}
      <select className="rounded-md bg-brand-deep px-3 py-2 text-brand-silver" value={value}
        onChange={(event) => onChange(event.currentTarget.value as T)}>
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{String(text)}</option>)}
      </select>
    </label>
  );
}

export function StadiumPreview({ script }: { script: MatchScript }) {
  const [variant, setVariant] = useState<StadiumVariant>("league");
  const [overrides, setOverrides] = useState<Partial<StadiumConfig>>({});
  const [quality, setQuality] = useState<QualityPreference>("high");
  const [mode, setMode] = useState<CameraMode>("broadcast");
  const [playing, setPlaying] = useState(true);
  const [position, setPosition] = useState(0);
  const clock = useRef({ offset: 0, startedAt: 0, playing: true });
  const fps = useRef<HTMLOutputElement>(null);
  const config = useMemo(() => ({
    ...stadiumConfigFor({ matchId: script.matchId, venue: variant }, script.home), ...overrides,
  }), [script, variant, overrides]);
  const camera = useMemo(() => ({ mode, autoGoal: false, behindPlayer: false, goalEnd: 1 as const }), [mode]);

  function readPosition() {
    const { offset, startedAt, playing } = clock.current;
    return Math.min(script.durationMs, offset + (playing && startedAt ? performance.now() - startedAt : 0));
  }

  function togglePlayback() {
    const offset = position === script.durationMs ? 0 : readPosition();
    clock.current = { offset, startedAt: performance.now(), playing: !playing };
    setPosition(offset);
    setPlaying(!playing);
  }

  useEffect(() => {
    if (!playing) return;
    clock.current.startedAt ||= performance.now();
    const timer = window.setInterval(() => {
      const { offset, startedAt } = clock.current;
      const next = Math.min(script.durationMs, offset + performance.now() - startedAt);
      setPosition(next);
      if (next === script.durationMs) {
        clock.current = { offset: next, startedAt: 0, playing: false };
        setPlaying(false);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [playing, script.durationMs]);

  const display = scoreboardText(matchFrame(script, position));
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Setting label="Stadyum varyasyonu" value={variant}
          options={{ league: stadiumVariants.league.label, premium: stadiumVariants.premium.label,
            training: stadiumVariants.training.label, final: stadiumVariants.final.label }}
          onChange={(value) => { setVariant(value); setOverrides({}); }} />
        <Setting label="Işık" value={config.lighting} options={lights}
          onChange={(lighting) => setOverrides((current) => ({ ...current, lighting }))} />
        <Setting label="Seyirci yoğunluğu" value={config.crowdDensity} options={densities}
          onChange={(crowdDensity) => setOverrides((current) => ({ ...current, crowdDensity }))} />
        <Setting label="Biçme deseni" value={config.pattern} options={patterns}
          onChange={(pattern) => setOverrides((current) => ({ ...current, pattern }))} />
        <QualitySettings preference={quality} onChange={setQuality} />
      </div>
      <CameraModeSelector mode={mode} onChange={setMode} />
      <div className="flex flex-wrap items-center gap-3 tabular-nums">
        <button type="button" className="rounded-md bg-brand-deep px-3 py-2 font-display text-brand-silver"
          onClick={togglePlayback}>{playing ? "Durdur" : "Oynat"}</button>
        <span>{script.home.name} {display.score} {script.away.name} · {display.time}</span>
      </div>
      <div data-camera-mode={mode} data-stadium-variant={variant} data-testid="stadium-preview" className="aspect-[16/10] w-full">
        {quality === "2d" ? <MatchPitch script={script} readPosition={readPosition} /> :
          <MatchScene3D script={script} {...display} readPosition={readPosition}
            pausedPosition={playing ? undefined : position} cameraPreference={camera}
            preference={quality} stadium={config} fpsOutput={fps} showRenderStats />}
      </div>
      {quality !== "2d" && <p className="text-sm tabular-nums">Son ölçüm <output key={quality} ref={fps}>Ölçülüyor</output></p>}
    </>
  );
}
