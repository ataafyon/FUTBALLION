import type { KitColors } from "@futballion/shared";
import { useState } from "react";
import { ClubCrest } from "@/features/crest/components/ClubCrest";
import { CrestEditor } from "@/features/crest/components/CrestEditor";
import type { ClubAppearance, LocalClub } from "../lib/club";
import { saveAppearance } from "../lib/storage";

const secondaryButton = "rounded-lg border border-brand-green px-4 py-2 font-semibold";
const kitFields = [
  { key: "primary", label: "Ana renk" },
  { key: "secondary", label: "İkinci renk" },
] as const;

function KitEditor({ label, colors, onChange }: {
  label: string;
  colors: KitColors;
  onChange: (colors: KitColors) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">{label}</legend>
      {kitFields.map(({ key, label }) => (
        <label key={key} className="flex items-center gap-3 text-sm">
          <input
            type="color"
            value={colors[key]}
            onChange={(event) => onChange({ ...colors, [key]: event.target.value })}
            className="h-9 w-12 cursor-pointer rounded border border-brand-green bg-brand-charcoal"
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

export function AppearanceEditor({ club, onCancel, onSave }: {
  club: LocalClub;
  onCancel: () => void;
  onSave: (club: LocalClub) => void;
}) {
  const [appearance, setAppearance] = useState<ClubAppearance>({ crest: club.crest, kits: club.kits });
  const [saveError, setSaveError] = useState(false);

  function setKit(side: "home" | "away", colors: KitColors) {
    setAppearance((current) => ({ ...current, kits: { ...current.kits, [side]: colors } }));
  }

  return (
    <section className="rounded-2xl border border-brand-green bg-brand-deep p-4 sm:p-6">
      <h2 className="mb-4 font-display text-xl font-bold italic">Logo ve formalar</h2>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="overflow-x-auto">
          <CrestEditor
            crest={appearance.crest}
            name={club.name}
            text={club.shortName}
            onChange={(crest) => setAppearance((current) => ({ ...current, crest }))}
          />
        </div>
        <div className="space-y-4">
          <ClubCrest crest={appearance.crest} name={club.name} size={112} />
          <KitEditor label="İç saha forması" colors={appearance.kits.home} onChange={(colors) => setKit("home", colors)} />
          {appearance.kits.away ? (
            <KitEditor label="Deplasman forması" colors={appearance.kits.away} onChange={(colors) => setKit("away", colors)} />
          ) : (
            <button type="button" className={secondaryButton} onClick={() => setKit("away", appearance.kits.home)}>
              Deplasman forması ekle
            </button>
          )}
        </div>
      </div>
      {saveError && <p role="alert" className="mt-4">Değişiklikler kaydedilemedi. Tekrar dene.</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          className="rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal"
          onClick={() => {
            const updated = saveAppearance(club, appearance);
            if (updated) onSave(updated);
            else setSaveError(true);
          }}
        >
          Kaydet
        </button>
        <button type="button" className={secondaryButton} onClick={onCancel}>Vazgeç</button>
      </div>
    </section>
  );
}
