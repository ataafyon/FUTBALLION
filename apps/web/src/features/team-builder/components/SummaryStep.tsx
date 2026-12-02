import { ROLE_LABELS, ROLES, STARTING_ATTRIBUTE } from "@futballion/shared";
import { countByRole, formatAverageAge } from "../../squad/lib/squad";
import type { ClubDraft } from "../lib/types";
import { ClubCrest } from "@/features/crest/components/ClubCrest";

export function SummaryStep({ draft }: { draft: ClubDraft }) {
  const counts = countByRole(draft.players);
  const avgAge = draft.players.reduce((s, p) => s + p.age, 0) / Math.max(1, draft.players.length);

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <ClubCrest crest={draft.crest} name={draft.name} size={140} />
      <div>
        <h2 className="font-display text-3xl font-extrabold italic text-brand-silver">{draft.name}</h2>
        <p className="tracking-[0.3em] text-brand-silver">{draft.shortName}</p>
      </div>
      <dl className="grid w-full max-w-md grid-cols-2 gap-3 text-left sm:grid-cols-3">
        {ROLES.filter((role) => counts[role] > 0).map((role) => (
          <div key={role} className="rounded-lg border border-brand-green/50 bg-brand-deep/40 p-3">
            <dt className="text-xs text-brand-silver">{ROLE_LABELS[role]}</dt>
            <dd className="font-display text-2xl font-bold italic text-brand-silver">{counts[role]}</dd>
          </div>
        ))}
        <div className="rounded-lg border border-brand-green/50 bg-brand-deep/40 p-3">
          <dt className="text-xs text-brand-silver">Ortalama yaş</dt>
          <dd className="font-display text-2xl font-bold italic text-brand-silver">{formatAverageAge(avgAge)}</dd>
        </div>
        <div className="rounded-lg border border-brand-gold/50 bg-brand-deep/40 p-3">
          <dt className="text-xs text-brand-silver">Tüm özellikler</dt>
          <dd className="font-display text-2xl font-bold italic text-brand-gold">{STARTING_ATTRIBUTE}</dd>
        </div>
      </dl>
    </div>
  );
}
