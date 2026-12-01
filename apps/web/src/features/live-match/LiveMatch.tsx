"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { placeDemoLineups, type ZonedScript } from "../live-match-data/lineups";
import { FullscreenButton } from "../fullscreen/FullscreenButton";
import { MatchAudio } from "../match-3d/audio/MatchAudio";
import { CameraModeSelector, type CameraMode } from "../match-3d/camera";
import { QualitySettings } from "../match-3d/quality/QualitySettings";
import { parseBatterySaverChoice } from "../match-3d/quality/battery-saver";
import { useBatterySaver } from "../match-3d/quality/useBatterySaver";
import { useQualityPreference } from "./useQualityPreference";
import { matchFrame, matchTimeLabel } from "./lib/clock";
import { MatchLineups } from "./MatchLineups";
import { MatchPitch } from "./MatchPitch";
import { useMatchClock } from "./useMatchClock";

const Scene3D = dynamic(() => import("./MatchScene3D"), {
  ssr: false,
  loading: () => <p>3D saha yükleniyor…</p>,
});
const button = "rounded-lg border border-brand-green bg-brand-deep px-2.5 py-1.5 text-sm font-bold enabled:hover:border-brand-lime focus-visible:outline-2 focus-visible:outline-brand-lime disabled:opacity-50";
const selected = "border-brand-lime text-brand-lime";

export function LiveMatch({ script: source, startAt, serverNow, reportHref, liveIsGrowing = false }: {
  script: ZonedScript;
  startAt?: number;
  serverNow?: number;
  reportHref?: string;
  liveIsGrowing?: boolean;
}) {
  const script = useMemo(() => source.matchId === "demo" ? placeDemoLineups(source) : source, [source]);
  const clock = useMatchClock(script, { startAt, serverNow });
  const elapsedMs = clock.waiting ? -1 : clock.position;
  const pausedPosition = clock.playing && !clock.waiting ? undefined : elapsedMs;
  const frame = matchFrame(script, elapsedMs);
  const [mode, setMode] = useState<CameraMode>("broadcast");
  const quality = useQualityPreference();
  const battery = useBatterySaver();
  const using3D = quality.preference !== "2d";
  const [showPhoneHint, setShowPhoneHint] = useState(true);
  const [showFps, setShowFps] = useState(false);
  const fpsOutput = useRef<HTMLOutputElement>(null);
  const scrubber = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (scrubber.current) scrubber.current.valueAsNumber = clock.position;
  }, [clock.position, clock.limit]);

  return (
    <section aria-label="Canlı maç oynatıcısı" data-camera-mode={mode} className="relative isolate mx-auto flex max-w-5xl flex-col gap-2 rounded-2xl border border-brand-green bg-brand-charcoal p-3 text-brand-silver [@media(orientation:landscape)_and_(max-height:540px)]:fixed [@media(orientation:landscape)_and_(max-height:540px)]:inset-0 [@media(orientation:landscape)_and_(max-height:540px)]:z-50 [@media(orientation:landscape)_and_(max-height:540px)]:max-w-none [@media(orientation:landscape)_and_(max-height:540px)]:rounded-none">
      <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 text-center font-display font-extrabold">
        <h2 className="min-w-0 break-words">{script.home.name}</h2>
        <div>
          <p aria-label={`Skor ${frame.score.home} – ${frame.score.away}`} className="text-2xl tabular-nums leading-none">{frame.score.home} – {frame.score.away}</p>
          <p className="text-sm tabular-nums text-brand-lime">{matchTimeLabel(frame)}</p>
        </div>
        <h2 className="min-w-0 break-words">{script.away.name}</h2>
      </header>

      <div className={`relative grid h-[min(54vw,28rem)] min-h-0 min-w-0 grid-cols-1 grid-rows-1 place-items-center overflow-hidden rounded-xl bg-brand-deep/40 [@media(orientation:landscape)_and_(max-height:540px)]:h-auto [@media(orientation:landscape)_and_(max-height:540px)]:flex-1 ${using3D ? "[@media(orientation:portrait)_and_(max-width:767px)]:h-auto [@media(orientation:portrait)_and_(max-width:767px)]:aspect-[100/62] [@media(orientation:portrait)_and_(max-width:767px)]:w-full" : ""}`}>
        {using3D ? <Scene3D script={script} readPosition={clock.readPosition} pausedPosition={pausedPosition} mode={mode} preference={quality.preference} fpsOutput={fpsOutput} batterySaver={battery.active} /> : <MatchPitch script={script} readPosition={clock.readPosition} />}
        {using3D && showFps && (
          <output ref={fpsOutput} aria-live="off" className="pointer-events-none absolute right-2 top-2 z-30 rounded bg-brand-charcoal/80 px-2 py-1 text-xs text-brand-silver">
            FPS ölçülüyor…
          </output>
        )}
        {frame.goal && (
          <div className="pointer-events-none absolute left-1/2 top-2 z-30 -translate-x-1/2 rounded-lg bg-brand-charcoal/80 px-3">
            <strong className="font-display text-2xl font-black italic text-brand-lime sm:text-4xl">GOL!</strong>
          </div>
        )}
      </div>

      {using3D && showPhoneHint && (
        <div className="hidden items-center justify-between gap-2 rounded-lg bg-brand-deep px-2 py-1 text-xs [@media(orientation:portrait)_and_(max-width:767px)]:flex">
          <p>Yatay çevir / Tam ekran</p>
          <button type="button" className={button} onClick={() => setShowPhoneHint(false)}>Kapat</button>
        </div>
      )}

      <div aria-label="Spiker altyazıları" className="[@media(orientation:landscape)_and_(max-height:540px)]:order-3 flex h-28 shrink-0 flex-col justify-end overflow-auto rounded-lg bg-brand-deep/40 p-2 text-sm [@media(orientation:landscape)_and_(max-height:540px)]:h-20">
        <ul className="overflow-auto" aria-hidden="true">
          {frame.subtitles.map((item) => (
            <li key={item.id} className={item === frame.action ? "font-bold text-brand-lime" : "text-brand-silver/80"}>{item.commentary}</li>
          ))}
        </ul>
        <p aria-live="polite" aria-atomic="true" className={frame.action ? "sr-only" : ""}>{frame.action?.commentary ?? "Maçın başlaması bekleniyor."}</p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:order-2 [@media(orientation:landscape)_and_(max-height:540px)]:z-40 [@media(orientation:landscape)_and_(max-height:540px)]:-mt-14 [@media(orientation:landscape)_and_(max-height:540px)]:mx-2 [@media(orientation:landscape)_and_(max-height:540px)]:rounded-lg [@media(orientation:landscape)_and_(max-height:540px)]:bg-brand-charcoal/60 [@media(orientation:landscape)_and_(max-height:540px)]:p-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:backdrop-blur" aria-label="Oynatma kontrolleri" role="group">
        <button type="button" className={button} disabled={liveIsGrowing} onClick={clock.togglePlaying}>
          {clock.playing ? "Durdur" : !liveIsGrowing && clock.position >= script.durationMs ? "Tekrarı izle" : "Oynat"}
        </button>
        {([1, 2, 4] as const).map((rate) => (
          <button type="button" key={rate} className={`${button} ${clock.rate === rate ? selected : ""}`} aria-pressed={clock.rate === rate} disabled={liveIsGrowing} onClick={() => clock.setRate(rate)}>{rate}×</button>
        ))}
        <input
          type="range"
          aria-label="Oynatma konumu"
          aria-valuetext={`${frame.minute}. dakika, ${frame.second}. saniye`}
          className="min-w-20 flex-1 accent-brand-lime"
          min={0}
          max={clock.limit}
          ref={scrubber}
          defaultValue={0}
          disabled={liveIsGrowing || clock.limit === 0}
          onChange={(event) => clock.seek(event.currentTarget.valueAsNumber)}
        />
        {startAt !== undefined && (
          <button type="button" className={`${button} ${clock.followingLive ? selected : ""}`} onClick={clock.goLive} disabled={clock.followingLive}>{clock.followingLive ? "Canlı" : "Canlıya dön"}</button>
        )}
        <button type="button" className={button} onClick={() => quality.setPreference(using3D ? "2d" : "auto")}>
          {using3D ? "2D’ye geç" : "3D’ye geç"}
        </button>
        {reportHref && clock.limit >= script.durationMs && (
          <Link href={reportHref} prefetch={false} className={button}>Maç raporu</Link>
        )}
        <details className="relative z-40">
          <summary className={button + " cursor-pointer"}>Yayın ayarları</summary>
          <div className="absolute bottom-full right-0 mb-2 grid w-64 max-w-[80vw] gap-2 rounded-lg border border-brand-green bg-brand-charcoal p-2">
            <QualitySettings preference={quality.preference} onChange={quality.setPreference} />
            {using3D && <CameraModeSelector mode={mode} onChange={setMode} />}
            {using3D && (
              <label className="flex items-center gap-2 font-display text-brand-silver">
                <input type="checkbox" className="accent-brand-lime" checked={showFps} onChange={(event) => setShowFps(event.currentTarget.checked)} />
                FPS göster
              </label>
            )}
            {using3D && (
              <label className="grid gap-1 font-display text-brand-silver">
                Pil tasarrufu (30 fps, gölgesiz)
                <select value={battery.choice} onChange={(event) => battery.setChoice(parseBatterySaverChoice(event.currentTarget.value))}
                  className="min-h-9 rounded border border-brand-green bg-brand-charcoal px-2">
                  <option value="auto">Otomatik (pil %20 altı)</option>
                  <option value="on">Açık</option>
                  <option value="off">Kapalı</option>
                </select>
              </label>
            )}
            <MatchAudio script={script} elapsedMs={elapsedMs} playing={clock.playing} />
          </div>
        </details>
        <FullscreenButton className="relative z-40" />
      </div>
      <div className="[@media(orientation:landscape)_and_(max-height:540px)]:order-4">
        <MatchLineups homeName={script.home.name} awayName={script.away.name} script={script} />
      </div>
    </section>
  );
}
