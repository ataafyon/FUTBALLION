"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { reportClientError } from "../../lib/error-report";
import { placeDemoLineups, type ZonedScript } from "../live-match-data/lineups";
import { FullscreenButton } from "../fullscreen/FullscreenButton";
import { MatchAudio } from "../match-3d/audio/MatchAudio";
import { CameraModeSelector } from "../match-3d/camera";
import { useCameraPreference } from "../match-3d/camera/camera-preference";
import { QualitySettings } from "../match-3d/quality/QualitySettings";
import { useQualityPreference } from "./useQualityPreference";
import { matchFrame } from "./lib/clock";
import { MatchLineups } from "./MatchLineups";
import { ShootoutScene } from "../match-3d/scene/ShootoutScene";
import { ShootoutList } from "../match-report/components/ShootoutList";
import { MatchPitch } from "./MatchPitch";
import { scoreboardText } from "../match-3d/stadium/scoreboard/text";
import { useMatchClock } from "./useMatchClock";
import { applyRenderFailure, PERF_TRACE_KEY, perfTraceEnabled } from "./lib/render-failure";
import { Scene3DBoundary } from "./Scene3DBoundary";

import { useViewingMode, ViewingModeControl } from "./ViewingModeControl";

// Performans ölçümü izni (tarayıcıda saklanır; varsayılan açık).
const PERF_TRACE_EVENT = "futballion:perf-trace";
function readPerfTrace() {
  try { return perfTraceEnabled(window.localStorage.getItem(PERF_TRACE_KEY)); } catch { return true; }
}
function writePerfTrace(enabled: boolean) {
  try { window.localStorage.setItem(PERF_TRACE_KEY, enabled ? "on" : "off"); } catch { /* depolama kapalı */ }
  window.dispatchEvent(new Event(PERF_TRACE_EVENT));
}
function subscribePerfTrace(onChange: () => void) {
  window.addEventListener(PERF_TRACE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PERF_TRACE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const Scene3D = dynamic(() => import("./MatchScene3D"), {
  ssr: false,
  loading: () => <p>3D saha yükleniyor…</p>,
});
const button = "rounded-lg border border-brand-green bg-brand-deep px-2.5 py-1.5 text-sm font-bold enabled:hover:border-brand-lime focus-visible:outline-2 focus-visible:outline-brand-lime disabled:opacity-50";
const selected = "border-brand-lime text-brand-lime";

export function LiveMatch({ script: source, startAt, kickoffAt = startAt, serverNow, reportHref, liveIsGrowing = false }: {
  script: ZonedScript;
  startAt?: number;
  kickoffAt?: number;
  serverNow?: number;
  reportHref?: string;
  liveIsGrowing?: boolean;
}) {
  const [viewingMode, setViewingMode] = useViewingMode();
  const script = useMemo(() => {
    const base = source.matchId === "demo" ? placeDemoLineups(source) : source;
    if (viewingMode !== "full" || !base.extendedHighlights?.length) return base;
    const moments = new Set(base.extendedHighlights);
    return { ...base, actions: base.actions.map((action) => moments.has(action.t)
      ? { ...action, highlight: true, commentary: action.commentary || "Tehlikeli atak." } : action) };
  }, [source, viewingMode]);
  const [cameraPreference, setCameraPreference] = useCameraPreference();
  const { mode, autoGoal, goalEnd, behindPlayer, goalReplays = true } = cameraPreference;
  const clock = useMatchClock(script, { startAt, serverNow, goalReplays, liveIsGrowing, mode: viewingMode, extendedHighlights: source.extendedHighlights });
  const elapsedMs = clock.waiting ? -1 : clock.position;
  const pausedPosition = clock.playing && !clock.waiting ? undefined : elapsedMs;
  const replaying = !!clock.replayGoal;
  const frame = matchFrame(script, elapsedMs);
  const display = scoreboardText(frame);
  const shootoutAction = frame.action?.kind === "shootout_kick" || frame.action?.kind === "shootout_result"
    ? frame.action : null;
  const extraEvents = frame.extraTime ? script.actions.filter((action) =>
    action.t <= elapsedMs && action.minute > 90 && [
      "goal", "save", "miss", "penalty_missed", "corner", "free_kick", "penalty",
      "yellow_card", "red_card", "injury", "substitution",
    ].includes(action.kind)) : [];
  const quality = useQualityPreference();
  const using3D = quality.preference !== "2d";
  const [showPhoneHint, setShowPhoneHint] = useState(true);
  const [showFps, setShowFps] = useState(false);
  const fpsOutput = useRef<HTMLOutputElement>(null);
  // GEL-13 (#316): 3D çökerse 2D'ye düş, kısa mesaj göster, anonim rapor gönder.
  const [renderMessage, setRenderMessage] = useState<string | null>(null);
  const perfTrace = useSyncExternalStore(subscribePerfTrace, readPerfTrace, () => true);
  const failureState = useRef({ preference: quality.preference, message: renderMessage });
  useEffect(() => {
    failureState.current = { preference: quality.preference, message: renderMessage };
  }, [quality.preference, renderMessage]);
  const { setPreference } = quality;
  const onRenderFailure = useCallback((kind: "react" | "webglcontextlost", error?: unknown) => {
    const previous = failureState.current.preference;
    const next = applyRenderFailure(failureState.current, kind);
    if (next.report) reportClientError(kind, error ?? "WebGL bağlamı kayboldu", { quality: previous });
    setPreference(next.preference);
    setRenderMessage(next.message);
  }, [setPreference]);
  const onContextLost = useCallback(() => onRenderFailure("webglcontextlost"), [onRenderFailure]);
  const onSceneError = useCallback((error: unknown) => onRenderFailure("react", error), [onRenderFailure]);
  const onPerformance = useCallback((trace: { fps: number; qualityDrops: number }) => {
    reportClientError("performance", "", { quality: failureState.current.preference, ...trace });
  }, []);
  const scrubber = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (scrubber.current) scrubber.current.valueAsNumber = clock.position;
  }, [clock.position, clock.limit]);

  return (
    <section aria-label="Canlı maç oynatıcısı" data-camera-mode={mode} className="relative isolate mx-auto flex max-w-5xl flex-col gap-2 rounded-2xl border border-brand-green bg-brand-charcoal p-3 text-brand-silver [@media(orientation:landscape)_and_(max-height:540px)]:fixed [@media(orientation:landscape)_and_(max-height:540px)]:inset-0 [@media(orientation:landscape)_and_(max-height:540px)]:z-50 [@media(orientation:landscape)_and_(max-height:540px)]:max-w-none [@media(orientation:landscape)_and_(max-height:540px)]:rounded-none">
      <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 text-center font-display font-extrabold">
        <h2 className="min-w-0 break-words">{script.home.name}</h2>
        <div>
          <p aria-label={`Skor ${display.score}`} className="text-2xl tabular-nums leading-none">{display.score}</p>
          <p className="text-sm tabular-nums text-brand-lime">{display.time}</p>
        </div>
        <h2 className="min-w-0 break-words">{script.away.name}</h2>
      </header>

      <div className={`relative grid h-[min(54vw,28rem)] min-h-0 min-w-0 grid-cols-1 grid-rows-1 place-items-center overflow-hidden rounded-xl bg-brand-deep/40 [@media(orientation:landscape)_and_(max-height:540px)]:h-auto [@media(orientation:landscape)_and_(max-height:540px)]:flex-1 ${using3D ? "[@media(orientation:portrait)_and_(max-width:767px)]:h-auto [@media(orientation:portrait)_and_(max-width:767px)]:aspect-[100/62] [@media(orientation:portrait)_and_(max-width:767px)]:w-full" : ""}`}>
        {shootoutAction && !replaying
          ? <ShootoutScene action={shootoutAction} readPosition={clock.readPosition} perspective={using3D} />
          : using3D ? (
            <Scene3DBoundary onFailure={onSceneError}>
              <Scene3D script={script} kickoffAt={kickoffAt} score={display.score} time={display.time} readPosition={clock.readPosition} readCameraFrame={clock.readCameraFrame} pausedPosition={pausedPosition} cameraPreference={cameraPreference} preference={quality.preference} fpsOutput={fpsOutput}
                onContextLost={onContextLost} onPerformance={perfTrace ? onPerformance : undefined} />
            </Scene3DBoundary>
          ) : <MatchPitch script={script} readPosition={clock.readPosition} />}
        {renderMessage && !using3D && (
          <p role="status" className="absolute left-2 top-2 z-30 flex items-center gap-2 rounded bg-brand-charcoal/80 px-2 py-1 text-xs text-brand-silver">
            {renderMessage}
            <button type="button" aria-label="Mesajı kapat" className="font-bold text-brand-lime" onClick={() => setRenderMessage(null)}>×</button>
          </p>
        )}
        {using3D && showFps && !shootoutAction && (
          <output ref={fpsOutput} aria-live="off" className="pointer-events-none absolute right-2 top-2 z-30 rounded bg-brand-charcoal/80 px-2 py-1 text-xs text-brand-silver">
            FPS ölçülüyor…
          </output>
        )}
        {(clock.jump || clock.awaitingHighlight) && (
          <strong role="status" className="absolute z-30 rounded-lg bg-brand-charcoal px-3 py-2 font-display text-brand-silver">
            {clock.jump || "Bekleniyor…"}
          </strong>
        )}
        {replaying && (
          <strong role="status" className="pointer-events-none absolute left-2 top-2 z-30 rounded bg-brand-charcoal px-2 py-1 font-display text-brand-lime">TEKRAR</strong>
        )}
        {!replaying && frame.goal && (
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

      <div aria-label="Spiker altyazıları" className="flex h-28 shrink-0 flex-col justify-end overflow-auto rounded-lg bg-brand-deep/40 p-2 text-sm [@media(orientation:landscape)_and_(max-height:540px)]:h-20">
        <ul className="overflow-auto" aria-hidden="true">
          {frame.subtitles.map((item) => (
            <li key={item.id} className={item === frame.action ? "font-bold text-brand-lime" : "text-brand-silver/80"}>{item.commentary}</li>
          ))}
        </ul>
        <p aria-live="polite" aria-atomic="true" className={frame.action ? "sr-only" : ""}>{frame.action?.commentary ?? "Maçın başlaması bekleniyor."}</p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5" aria-label="Oynatma kontrolleri" role="group">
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
          disabled={liveIsGrowing || viewingMode !== "full" || clock.limit === 0}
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
        <ViewingModeControl mode={viewingMode} onChange={setViewingMode} />
        <details className="relative z-40">
          <summary className={button + " cursor-pointer"}>Yayın ayarları</summary>
          <div className="absolute bottom-full right-0 mb-2 grid w-64 max-w-[80vw] gap-2 rounded-lg border border-brand-green bg-brand-charcoal p-2">
            <QualitySettings preference={quality.preference} onChange={quality.setPreference} />
            <button type="button" className={button} aria-pressed={viewingMode === "goals" || goalReplays} disabled={viewingMode === "goals"} onClick={() => setCameraPreference({ goalReplays: !goalReplays })}>
              Gol tekrarları: {viewingMode === "goals" || goalReplays ? "Açık" : "Kapalı"}
            </button>
            {using3D && <CameraModeSelector mode={mode} onChange={(mode) => setCameraPreference({ mode })} />}
            {using3D && mode === "cinematic" && (
              <label className="flex items-center gap-2 font-display">
                <input type="checkbox" className="accent-brand-lime" checked={behindPlayer}
                  onChange={(event) => setCameraPreference({ behindPlayer: event.currentTarget.checked })} />
                Oyuncu arkası
              </label>
            )}
            {using3D && mode === "behind-goal" && (
              <>
                <label className="flex items-center gap-2 font-display">
                  <input type="checkbox" className="accent-brand-lime" checked={autoGoal}
                    onChange={(event) => setCameraPreference({ autoGoal: event.currentTarget.checked })} />
                  Şut ve golde kaleyi otomatik seç
                </label>
                <label className="flex items-center gap-2 font-display">
                  Kale
                  <select className="bg-brand-deep text-brand-silver" value={goalEnd}
                    onChange={(event) => setCameraPreference({ goalEnd: event.currentTarget.value === "-1" ? -1 : 1, autoGoal: false })}>
                    <option value={-1}>Sol kale</option>
                    <option value={1}>Sağ kale</option>
                  </select>
                </label>
              </>
            )}
            {using3D && (
              <label className="flex items-center gap-2 font-display text-brand-silver">
                <input type="checkbox" className="accent-brand-lime" checked={showFps} onChange={(event) => setShowFps(event.currentTarget.checked)} />
                FPS göster
              </label>
            )}
            <label className="flex items-center gap-2 font-display text-brand-silver">
              <input type="checkbox" className="accent-brand-lime" checked={perfTrace} onChange={(event) => writePerfTrace(event.currentTarget.checked)} />
              Anonim performans ölçümü gönder
            </label>
            <MatchAudio script={script} elapsedMs={elapsedMs} playing={clock.playing && !replaying && !clock.jump && !clock.awaitingHighlight} />
          </div>
        </details>
        <FullscreenButton className="relative z-40" />
      </div>
      {frame.extraTime && (
        <details className="shrink-0 rounded-lg bg-brand-deep px-3 py-2 text-sm">
          <summary className="cursor-pointer font-display font-bold">Uzatma</summary>
          {extraEvents.length ? (
            <ul className="mt-2 max-h-36 overflow-auto">
              {extraEvents.map((action) => <li key={action.id}>{action.minute}′ {action.commentary}</li>)}
            </ul>
          ) : <p>Henüz uzatma olayı yok.</p>}
        </details>
      )}
      {frame.shootout && <ShootoutList kicks={frame.kicks.flatMap(({ shootout, side }) =>
        shootout && side ? [{ ...shootout, team: script[side].name }] : []
      )} />}
      <MatchLineups homeName={script.home.name} awayName={script.away.name} script={script} />
    </section>
  );
}
