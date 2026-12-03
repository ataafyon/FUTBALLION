"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { placeDemoLineups, type ZonedScript } from "../live-match-data/lineups";
import { FullscreenButton } from "../fullscreen/FullscreenButton";
import { MatchAudio } from "../match-3d/audio/MatchAudio";
import { CameraModeSelector } from "../match-3d/camera";
import { useCameraPreference } from "../match-3d/camera/camera-preference";
import { QualitySettings } from "../match-3d/quality/QualitySettings";
import { useQualityPreference } from "./useQualityPreference";
import { usePlayerLabelPreference } from "./usePlayerLabelPreference";
import { LABEL_MODES, parseLabelMode } from "./lib/labels";
import { matchFrame } from "./lib/clock";
import { goalBannerAt, minuteLabel, timelineAt } from "./lib/scoreboard";
import { ARROW_STEP_MS, keyCommand, nextMomentTarget, rewindTarget } from "./lib/timeline";
import { MatchLineups } from "./MatchLineups";
import { EventTimeline, GoalBand, Scorebug } from "./Scorebug";
import { Timeline } from "./Timeline";
import { ShootoutScene } from "../match-3d/scene/ShootoutScene";
import { ShootoutList } from "../match-report/components/ShootoutList";
import { MatchPitch } from "./MatchPitch";
import { scoreboardText } from "../match-3d/stadium/scoreboard/text";
import { ShareMatchButton } from "../match-report/components/ShareMatchButton";
import { matchUuid } from "../match-report/lib/share-path";
import { useMatchClock } from "./useMatchClock";

import { useViewingMode, ViewingModeControl } from "./ViewingModeControl";

const Scene3D = dynamic(() => import("./MatchScene3D"), {
  ssr: false,
  loading: () => <p>3D saha yükleniyor…</p>,
});
// Dokunma alanı en az 44×44 px (GÖR-29).
const button = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-brand-green bg-brand-deep px-2.5 py-1.5 text-sm font-bold enabled:hover:border-brand-lime focus-visible:outline-2 focus-visible:outline-brand-lime disabled:opacity-50";
const selected = "border-brand-lime text-brand-lime";
const FULLSCREEN_BUTTON = 'button[aria-label="Tam ekran"], button[aria-label="Tam ekrandan çık"]';

export function LiveMatch({ script: source, startAt, kickoffAt = startAt, serverNow, reportHref, liveIsGrowing = false, clip = false }: {
  script: ZonedScript;
  startAt?: number;
  kickoffAt?: number;
  serverNow?: number;
  reportHref?: string;
  liveIsGrowing?: boolean;
  clip?: boolean;
}) {
  const [preferredMode, setViewingMode] = useViewingMode();
  const viewingMode = clip ? "full" : preferredMode;
  const script = useMemo(() => {
    const base = source.matchId === "demo" ? placeDemoLineups(source) : source;
    if (viewingMode !== "full" || !base.extendedHighlights?.length) return base;
    const moments = new Set(base.extendedHighlights);
    return { ...base, actions: base.actions.map((action) => moments.has(action.t)
      ? { ...action, highlight: true, commentary: action.commentary || "Tehlikeli atak." } : action) };
  }, [source, viewingMode]);
  const [cameraPreference, setCameraPreference] = useCameraPreference();
  const { mode, autoGoal, goalEnd, behindPlayer, goalReplays = true } = cameraPreference;
  const clock = useMatchClock(script, { startAt, serverNow, goalReplays: !clip && goalReplays, liveIsGrowing, mode: viewingMode, extendedHighlights: source.extendedHighlights });
  const elapsedMs = clock.waiting ? -1 : clock.position;
  const pausedPosition = clock.playing && !clock.waiting ? undefined : elapsedMs;
  const replaying = !!clock.replayGoal;
  const frame = matchFrame(script, elapsedMs);
  const display = scoreboardText(frame);
  const shareable = !clip && startAt !== undefined && matchUuid.test(script.matchId);
  const goals = shareable ? script.actions.filter((action) => action.kind === "goal") : [];
  const shootoutAction = frame.action?.kind === "shootout_kick" || frame.action?.kind === "shootout_result"
    ? frame.action : null;
  const extraEvents = frame.extraTime ? script.actions.filter((action) =>
    action.t <= elapsedMs && action.minute > 90 && [
      "goal", "save", "miss", "penalty_missed", "corner", "free_kick", "penalty",
      "yellow_card", "red_card", "injury", "substitution",
    ].includes(action.kind)) : [];
  const timeline = timelineAt(script, elapsedMs);
  const banner = goalBannerAt(script, elapsedMs);
  const quality = useQualityPreference();
  const labels = usePlayerLabelPreference();
  const using3D = quality.preference !== "2d";
  const [showPhoneHint, setShowPhoneHint] = useState(true);
  const [showFps, setShowFps] = useState(false);
  const fpsOutput = useRef<HTMLOutputElement>(null);
  const scrubber = useRef<HTMLInputElement>(null);
  const player = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const canSeek = !liveIsGrowing && viewingMode === "full";
  const nextTarget = nextMomentTarget(script, clock.position, clock.limit);
  useEffect(() => {
    if (scrubber.current) scrubber.current.valueAsNumber = clock.position;
  }, [clock.position, clock.limit]);

  // Klavye: Boşluk oynat/durdur, ←/→ 5 sn, N sonraki önemli an, F tam ekran (giriş alanında çalışmaz).
  const keys = useRef({ clock, canSeek, nextTarget });
  useEffect(() => {
    keys.current = { clock, canSeek, nextTarget };
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const command = keyCommand({
        key: event.key, target: event.target instanceof HTMLElement ? event.target : null,
        ctrlKey: event.ctrlKey, metaKey: event.metaKey, altKey: event.altKey, repeat: event.repeat,
      });
      if (!command) return;
      const { clock: current, canSeek: seekable, nextTarget: next } = keys.current;
      if (command === "fullscreen") {
        player.current?.querySelector<HTMLButtonElement>(FULLSCREEN_BUTTON)?.click();
      } else if (liveIsGrowing || (!seekable && command !== "toggle")) {
        return;
      } else if (command === "toggle") {
        current.togglePlaying();
      } else if (command === "back") {
        current.seek(current.position - ARROW_STEP_MS);
      } else if (command === "forward") {
        current.seek(current.position + ARROW_STEP_MS);
      } else if (next !== null) {
        current.seek(next);
      }
      event.preventDefault();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [liveIsGrowing]);

  return (
    <section ref={player} aria-label="Canlı maç oynatıcısı" aria-keyshortcuts="Space ArrowLeft ArrowRight N F" data-camera-mode={mode} className="relative isolate mx-auto flex max-w-5xl flex-col gap-2 rounded-2xl border border-brand-green bg-brand-charcoal p-3 text-brand-silver [@media(orientation:landscape)_and_(max-height:540px)]:fixed [@media(orientation:landscape)_and_(max-height:540px)]:inset-0 [@media(orientation:landscape)_and_(max-height:540px)]:z-50 [@media(orientation:landscape)_and_(max-height:540px)]:max-w-none [@media(orientation:landscape)_and_(max-height:540px)]:rounded-none">
      <header className="shrink-0 space-y-1">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center font-display font-extrabold">
          <h2 className="min-w-0 break-words">{script.home.name}</h2>
          <div>
            <p aria-label={`Skor ${display.score}`} className="text-2xl tabular-nums leading-none">{display.score}</p>
            <p className="text-sm tabular-nums text-brand-lime">{display.time}</p>
          </div>
          <h2 className="min-w-0 break-words">{script.away.name}</h2>
        </div>
        <EventTimeline teams={script} entries={timeline} />
      </header>

      <div className={`relative grid h-[min(54vw,28rem)] min-h-0 min-w-0 grid-cols-1 grid-rows-1 place-items-center overflow-hidden rounded-xl bg-brand-deep/40 [@media(orientation:landscape)_and_(max-height:540px)]:h-auto [@media(orientation:landscape)_and_(max-height:540px)]:flex-1 ${using3D ? "[@media(orientation:portrait)_and_(max-width:767px)]:h-auto [@media(orientation:portrait)_and_(max-width:767px)]:aspect-[100/62] [@media(orientation:portrait)_and_(max-width:767px)]:w-full" : ""}`}>
        {shootoutAction && !replaying
          ? <ShootoutScene action={shootoutAction} readPosition={clock.readPosition} perspective={using3D} />
          : using3D ? <Scene3D script={script} kickoffAt={kickoffAt} score={display.score} time={display.time} readPosition={clock.readPosition} readCameraFrame={clock.readCameraFrame} pausedPosition={pausedPosition} cameraPreference={cameraPreference} preference={quality.preference} fpsOutput={fpsOutput} labelMode={labels.mode} /> : <MatchPitch script={script} readPosition={clock.readPosition} />}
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
        {!replaying && !shootoutAction && <Scorebug teams={script} score={frame.score} clock={display.time} />}
        {replaying && (
          <strong role="status" className="pointer-events-none absolute left-2 top-2 z-30 rounded bg-brand-charcoal px-2 py-1 font-display text-brand-lime">TEKRAR</strong>
        )}
        {!replaying && <GoalBand teams={script} banner={banner} />}
        {!replaying && !banner && frame.goal && (
          <div className="pointer-events-none absolute left-1/2 top-2 z-30 -translate-x-1/2 rounded-lg bg-brand-charcoal/80 px-3">
            <strong className="font-display text-2xl font-black italic text-brand-lime sm:text-4xl">GOL!</strong>
          </div>
        )}
        {using3D && showPhoneHint && !banner && (
          // Görüntünün üstünde durur; altyazıyı aşağı itip boşluk bırakmaz.
          <div className="absolute bottom-2 left-2 z-20 hidden items-center gap-2 rounded-lg bg-brand-charcoal/85 px-2 py-1 text-xs [@media(orientation:portrait)_and_(max-width:767px)]:flex">
            <p>Yatay çevir / Tam ekran</p>
            <button type="button" className={button} onClick={() => setShowPhoneHint(false)}>Kapat</button>
          </div>
        )}
      </div>

      {/* Görünür metin ve ekran okuyucu metni tek listeden: yeni satır bir kez okunur. */}
      <ol role="log" aria-live="polite" aria-label="Spiker altyazıları" className="flex h-28 shrink-0 flex-col justify-end overflow-auto rounded-lg bg-brand-deep/40 p-2 text-sm [@media(orientation:landscape)_and_(max-height:540px)]:h-20">
        {frame.subtitles.length === 0 && <li>Maçın başlaması bekleniyor.</li>}
        {frame.subtitles.map((item) => (
          <li key={item.id} className={item === frame.action ? "font-bold text-brand-lime" : "text-brand-silver/80"}>
            <span className="mr-1.5 tabular-nums">{minuteLabel(item.minute)}</span>{item.commentary}
          </li>
        ))}
      </ol>

      <div className="relative flex shrink-0 flex-wrap items-center gap-1.5" aria-label="Oynatma kontrolleri" role="group">
        <button type="button" className={button} disabled={liveIsGrowing} onClick={clock.togglePlaying}>
          {clock.playing ? "Durdur" : !liveIsGrowing && clock.position >= script.durationMs ? "Tekrarı izle" : "Oynat"}
        </button>
        {([1, 2, 4] as const).map((rate) => (
          <button type="button" key={rate} className={`${button} ${clock.rate === rate ? selected : ""}`} aria-pressed={clock.rate === rate} disabled={liveIsGrowing} onClick={() => clock.setRate(rate)}>{rate}×</button>
        ))}
        <Timeline script={script} limit={clock.limit} disabled={!canSeek} scrubber={scrubber} onSeek={clock.seek}
          valueText={`${frame.minute}. dakika, ${frame.second}. saniye`} />
        {/* Telefonda tek satır: oynat, hız, çubuk; diğerleri "⋯" menüsünde. */}
        <button type="button" className={`${button} md:hidden`} aria-expanded={menuOpen} aria-controls="mac-diger-kontroller"
          aria-label="Diğer kontroller" onClick={() => setMenuOpen(!menuOpen)}>⋯</button>
        <div id="mac-diger-kontroller"
          className={`${menuOpen ? "flex" : "hidden"} absolute bottom-full right-0 z-40 mb-2 w-max max-w-[calc(100vw-2rem)] flex-wrap justify-end gap-1.5 rounded-lg border border-brand-green bg-brand-charcoal p-2 md:static md:z-auto md:mb-0 md:flex md:w-auto md:max-w-none md:border-0 md:bg-transparent md:p-0`}>
          <button type="button" className={button} disabled={!canSeek || clock.position <= 0} onClick={() => clock.seek(rewindTarget(clock.position))}>
            <span aria-hidden="true">⟲</span>&nbsp;10 sn
          </button>
          <button type="button" className={button} disabled={!canSeek || nextTarget === null}
            onClick={() => nextTarget !== null && clock.seek(nextTarget)} aria-keyshortcuts="N">
            Sonraki önemli an&nbsp;<span aria-hidden="true">⏭</span>
          </button>
          {startAt !== undefined && (
            <button type="button" className={`${button} ${clock.followingLive ? selected : ""}`} onClick={clock.goLive} disabled={clock.followingLive}>{clock.followingLive ? "Canlı" : "Canlıya dön"}</button>
          )}
          <button type="button" className={button} onClick={() => quality.setPreference(using3D ? "2d" : "auto")}>
            {using3D ? "2D’ye geç" : "3D’ye geç"}
          </button>
          {reportHref && clock.limit >= script.durationMs && (
            <Link href={reportHref} prefetch={false} className={button}>Maç raporu</Link>
          )}
          {!clip && <ViewingModeControl mode={viewingMode} onChange={setViewingMode} />}
          <details className="relative z-40">
            <summary className={button + " cursor-pointer"}>Yayın ayarları</summary>
            <div className="absolute bottom-full right-0 mb-2 grid w-64 max-w-[80vw] gap-2 rounded-lg border border-brand-green bg-brand-charcoal p-2">
              <QualitySettings preference={quality.preference} onChange={quality.setPreference} />
              {!clip && <button type="button" className={button} aria-pressed={viewingMode === "goals" || goalReplays} disabled={viewingMode === "goals"} onClick={() => setCameraPreference({ goalReplays: !goalReplays })}>
                Gol tekrarları: {viewingMode === "goals" || goalReplays ? "Açık" : "Kapalı"}
              </button>}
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
                <label className="grid gap-1 font-display text-brand-silver">
                  Oyuncu adları
                  <select className="min-h-11 rounded-md border border-brand-green bg-brand-charcoal px-2 text-brand-silver"
                    value={labels.mode} onChange={(event) => labels.setMode(parseLabelMode(event.currentTarget.value))}>
                    {LABEL_MODES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              )}
              {using3D && (
                <label className="flex items-center gap-2 font-display text-brand-silver">
                  <input type="checkbox" className="accent-brand-lime" checked={showFps} onChange={(event) => setShowFps(event.currentTarget.checked)} />
                  FPS göster
                </label>
              )}
              <MatchAudio script={script} elapsedMs={elapsedMs} playing={clock.playing && !replaying && !clock.jump && !clock.awaitingHighlight} />
            </div>
          </details>
          <FullscreenButton className="relative z-40 inline-flex min-h-11 min-w-11 items-center justify-center" />
        </div>
      </div>
      <p className="sr-only">Kısayollar: Boşluk oynat veya durdur, sol ve sağ ok 5 saniye, N sonraki önemli an, F tam ekran.</p>
      {goals.some((goal) => goal.t + goal.duration <= clock.limit) && (
        <ul aria-label="Goller" className="divide-y divide-brand-green rounded-lg bg-brand-deep/40 px-2 text-sm">
          {goals.map((goal, index) => goal.t + goal.duration <= clock.limit && (
            <li key={goal.id} className="flex flex-wrap items-center justify-between gap-2 py-1">
              <span>{goal.minute} dk {script.players.find((player) => player.id === goal.actor)?.name ?? "Gol"}</span>
              <ShareMatchButton matchId={script.matchId} goal={index + 1} />
            </li>
          ))}
        </ul>
      )}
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
      {!clip && <MatchLineups homeName={script.home.name} awayName={script.away.name} script={script} />}
    </section>
  );
}
