"use client";

import { useState, type ComponentType } from "react";
import type { MatchScript } from "@futballion/match-script";
import { FullscreenButton } from "../fullscreen/FullscreenButton";
import { matchFrame } from "./lib/clock";
import { MatchPitch, type MatchSceneProps } from "./MatchPitch";
import { useMatchClock } from "./useMatchClock";

const button = "rounded-lg border border-brand-green bg-brand-deep px-2.5 py-1.5 text-sm font-bold enabled:hover:border-brand-lime focus-visible:outline-2 focus-visible:outline-brand-lime disabled:opacity-50";
const selected = "border-brand-lime text-brand-lime";

export function LiveMatch({ script, startAt, Scene3D }: {
  script: MatchScript;
  startAt?: number;
  Scene3D?: ComponentType<MatchSceneProps>;
}) {
  const clock = useMatchClock(script, { startAt });
  const frame = matchFrame(script, clock.waiting ? -1 : clock.position);
  const [prefer3D, setPrefer3D] = useState(false);
  const using3D = Boolean(prefer3D && Scene3D);
  const Scene = prefer3D && Scene3D ? Scene3D : MatchPitch;

  return (
    <section aria-label="Canlı maç oynatıcısı" className="relative isolate mx-auto flex max-w-5xl flex-col gap-2 rounded-2xl border border-brand-green bg-brand-charcoal p-3 text-brand-silver [@media(orientation:landscape)_and_(max-height:540px)]:fixed [@media(orientation:landscape)_and_(max-height:540px)]:inset-0 [@media(orientation:landscape)_and_(max-height:540px)]:z-50 [@media(orientation:landscape)_and_(max-height:540px)]:max-w-none [@media(orientation:landscape)_and_(max-height:540px)]:rounded-none">
      <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 text-center font-display font-extrabold">
        <h2 className="min-w-0 break-words">{script.home.name}</h2>
        <div>
          <p aria-label={`Skor ${frame.score.home} – ${frame.score.away}`} className="text-2xl tabular-nums leading-none">{frame.score.home} – {frame.score.away}</p>
          <p className="text-sm tabular-nums text-brand-lime">{frame.minute}′</p>
        </div>
        <h2 className="min-w-0 break-words">{script.away.name}</h2>
      </header>

      <div className="relative grid h-[min(54vw,28rem)] min-h-0 place-items-center overflow-hidden rounded-xl bg-brand-deep/40 [@media(orientation:landscape)_and_(max-height:540px)]:h-auto [@media(orientation:landscape)_and_(max-height:540px)]:flex-1">
        <Scene script={script} position={clock.position} action={frame.action} />
        {frame.goal && (
          <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center bg-brand-charcoal/50">
            <strong className="font-display text-6xl font-black italic text-brand-lime sm:text-8xl">GOL!</strong>
          </div>
        )}
      </div>

      <div aria-label="Spiker altyazıları" className="flex h-28 shrink-0 flex-col justify-end overflow-auto rounded-lg bg-brand-deep/40 p-2 text-sm [@media(orientation:landscape)_and_(max-height:540px)]:h-20">
        <ul className="overflow-auto" aria-hidden="true">
          {frame.subtitles.map((item) => (
            <li key={item.id} className={item === frame.action ? "font-bold text-brand-lime" : "text-brand-silver/80"}>{item.commentary}</li>
          ))}
        </ul>
        <p aria-live="polite" aria-atomic="true" className={frame.action ? "sr-only" : ""}>{frame.action?.commentary ?? "Maçın başlaması bekleniyor."}</p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5" aria-label="Oynatma kontrolleri" role="group">
        <button type="button" className={button} onClick={clock.togglePlaying}>{clock.playing ? "Durdur" : "Oynat"}</button>
        {([1, 2, 4] as const).map((rate) => (
          <button type="button" key={rate} className={`${button} ${clock.rate === rate ? selected : ""}`} aria-pressed={clock.rate === rate} onClick={() => clock.setRate(rate)}>{rate}×</button>
        ))}
        <input
          type="range"
          aria-label="Oynatma konumu"
          aria-valuetext={`${frame.minute}. dakika`}
          className="min-w-20 flex-1 accent-brand-lime"
          min={0}
          max={clock.limit}
          value={clock.position}
          disabled={clock.limit === 0}
          onChange={(event) => clock.seek(event.currentTarget.valueAsNumber)}
        />
        {startAt !== undefined && (
          <button type="button" className={`${button} ${clock.followingLive ? selected : ""}`} onClick={clock.goLive} disabled={clock.followingLive}>{clock.followingLive ? "Canlı" : "Canlıya dön"}</button>
        )}
        <button type="button" className={button} disabled={!Scene3D} onClick={() => setPrefer3D(!prefer3D)} aria-label={Scene3D ? undefined : "3D sahne henüz hazır değil"}>{using3D ? "2D’ye geç" : "3D’ye geç"}</button>
        <FullscreenButton className="relative z-40" />
      </div>
    </section>
  );
}
