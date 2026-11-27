"use client";

import { CLUB_NAME_MAX, suggestShortName } from "../lib/rules";
import type { ClubDraft, ValidationIssue } from "../lib/types";
import { CrestPreview } from "./CrestPreview";

const KIT_COLORS = [
  "#0b3d2e", "#1f7a4e", "#a6ff4d", "#d4af37", "#c9d1d9", "#ffffff",
  "#0e0f14", "#b91c1c", "#f97316", "#facc15", "#1d4ed8", "#38bdf8",
  "#7c3aed", "#db2777", "#78350f", "#475569",
];

function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-brand-silver">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {KIT_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={c}
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={`size-8 rounded-md border-2 ${value === c ? "border-brand-lime" : "border-brand-green/40"}`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
    </fieldset>
  );
}

export function ClubStep({
  draft,
  issues,
  onChange,
}: {
  draft: ClubDraft;
  issues: ValidationIssue[];
  onChange: (patch: Partial<ClubDraft>) => void;
}) {
  const nameError = issues.find((i) => i.field === "name");
  const shortError = issues.find((i) => i.field === "shortName");

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_auto]">
      <div className="space-y-6">
        <label className="block">
          <span className="mb-1 block text-sm text-brand-silver">Kulüp adı</span>
          <input
            value={draft.name}
            maxLength={CLUB_NAME_MAX}
            placeholder="ör. Yıldızspor"
            onChange={(e) => {
              const name = e.target.value;
              const autoShort = draft.shortName === "" || draft.shortName === suggestShortName(draft.name);
              onChange(autoShort ? { name, shortName: suggestShortName(name) } : { name });
            }}
            className="w-full rounded-lg border border-brand-green bg-brand-charcoal px-4 py-3 text-lg text-white outline-none focus:border-brand-lime"
          />
          {draft.name && nameError && <span className="mt-1 block text-sm text-red-400">{nameError.message}</span>}
        </label>

        <label className="block">
          <span className="mb-1 block text-sm text-brand-silver">Kısaltma (3 harf)</span>
          <input
            value={draft.shortName}
            maxLength={3}
            placeholder="YLD"
            onChange={(e) => onChange({ shortName: e.target.value.toLocaleUpperCase("tr-TR") })}
            className="w-32 rounded-lg border border-brand-green bg-brand-charcoal px-4 py-3 text-lg font-bold uppercase tracking-widest text-white outline-none focus:border-brand-lime"
          />
          {draft.shortName && shortError && (
            <span className="mt-1 block text-sm text-red-400">{shortError.message}</span>
          )}
        </label>

        <ColorPicker label="Ana renk" value={draft.primaryColor} onChange={(primaryColor) => onChange({ primaryColor })} />
        <ColorPicker
          label="İkinci renk"
          value={draft.secondaryColor}
          onChange={(secondaryColor) => onChange({ secondaryColor })}
        />
      </div>

      <div className="flex flex-col items-center gap-3 rounded-2xl border border-brand-green/50 bg-brand-charcoal/60 p-6 md:w-56">
        <CrestPreview shortName={draft.shortName} primary={draft.primaryColor} secondary={draft.secondaryColor} size={120} />
        <p className="text-center font-display text-lg font-bold italic text-white">{draft.name || "Kulübün"}</p>
        <p className="text-center text-xs text-brand-silver/60">Gerçek logo editörü ve logo yükleme yakında gelecek.</p>
      </div>
    </div>
  );
}
