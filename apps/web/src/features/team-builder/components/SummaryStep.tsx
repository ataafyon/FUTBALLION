import { POSITION_LABELS, POSITIONS, STARTING_ATTRIBUTE } from "@futballion/shared";
import { countByPosition } from "../lib/rules";
import type { ClubDraft } from "../lib/types";
import { CrestPreview } from "./CrestPreview";

export function SummaryStep({ draft }: { draft: ClubDraft }) {
  const counts = countByPosition(draft.players);
  const avgAge = draft.players.reduce((s, p) => s + p.age, 0) / Math.max(1, draft.players.length);

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <CrestPreview shortName={draft.shortName} primary={draft.primaryColor} secondary={draft.secondaryColor} size={140} />
      <div>
        <h2 className="font-display text-3xl font-extrabold italic text-white">{draft.name}</h2>
        <p className="tracking-[0.3em] text-brand-silver">{draft.shortName}</p>
      </div>
      <dl className="grid w-full max-w-md grid-cols-2 gap-3 text-left sm:grid-cols-3">
        {POSITIONS.map((pos) => (
          <div key={pos} className="rounded-lg border border-brand-green/50 bg-brand-deep/40 p-3">
            <dt className="text-xs text-brand-silver">{POSITION_LABELS[pos]}</dt>
            <dd className="font-display text-2xl font-bold italic text-white">{counts[pos]}</dd>
          </div>
        ))}
        <div className="rounded-lg border border-brand-green/50 bg-brand-deep/40 p-3">
          <dt className="text-xs text-brand-silver">Ortalama yaş</dt>
          <dd className="font-display text-2xl font-bold italic text-white">{avgAge.toFixed(1)}</dd>
        </div>
        <div className="rounded-lg border border-brand-gold/50 bg-brand-deep/40 p-3">
          <dt className="text-xs text-brand-silver">Tüm özellikler</dt>
          <dd className="font-display text-2xl font-bold italic text-brand-gold">{STARTING_ATTRIBUTE}</dd>
        </div>
      </dl>
    </div>
  );
}
