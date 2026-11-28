/** Oyun sayfaları yüklenirken: dönen top (CSS animasyonu). */
export default function GameLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-4 py-24">
      <svg
        viewBox="-22 -22 44 44"
        className="h-16 w-16 animate-spin [animation-duration:1.2s] motion-reduce:animate-none"
        aria-hidden="true"
      >
        <circle r="20" strokeWidth="2.5" className="fill-brand-charcoal stroke-brand-silver" />
        <path d="M 0 -7 L 6.7 -2.2 L 4.1 5.7 L -4.1 5.7 L -6.7 -2.2 Z" className="fill-brand-lime" />
        <g strokeWidth="2" className="stroke-brand-silver">
          <line x1="0" y1="-7" x2="0" y2="-20" />
          <line x1="6.7" y1="-2.2" x2="19" y2="-6.2" />
          <line x1="4.1" y1="5.7" x2="11.8" y2="16.2" />
          <line x1="-4.1" y1="5.7" x2="-11.8" y2="16.2" />
          <line x1="-6.7" y1="-2.2" x2="-19" y2="-6.2" />
        </g>
      </svg>
      <p className="font-display text-sm font-bold uppercase tracking-[0.25em] text-brand-silver">Yükleniyor…</p>
    </div>
  );
}
