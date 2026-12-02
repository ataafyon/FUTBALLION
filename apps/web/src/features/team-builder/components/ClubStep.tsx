"use client";

import type { Crest } from "@futballion/shared";
import { ClubCrest } from "@/features/crest/components/ClubCrest";
import { CrestEditor } from "@/features/crest/components/CrestEditor";
import { CLUB_NAME_MAX, suggestShortName } from "../lib/rules";
import type { ClubDraft, ValidationIssue } from "../lib/types";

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

  function setShortName(shortName: string): Partial<ClubDraft> {
    // Tasarlanmış logodaki kısaltma, kulüp kısaltmasıyla hep aynı kalır.
    return draft.crest.type === "designed" ? { shortName, crest: { ...draft.crest, text: shortName } } : { shortName };
  }

  function setCrest(crest: Crest) {
    // Forma renkleri tasarlanmış logodan gelir; yüklenen logoda son seçilen renkler kalır.
    onChange(
      crest.type === "designed"
        ? { crest, primaryColor: crest.primaryColor, secondaryColor: crest.accentColor }
        : { crest },
    );
  }

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_15rem]">
      <div className="space-y-6">
        <label className="block">
          <span className="mb-1.5 block font-display font-bold italic text-brand-silver">Kulüp adı</span>
          <input
            value={draft.name}
            maxLength={CLUB_NAME_MAX}
            placeholder="ör. Yıldızspor"
            onChange={(e) => {
              const name = e.target.value;
              const autoShort = draft.shortName === "" || draft.shortName === suggestShortName(draft.name);
              onChange(autoShort ? { name, ...setShortName(suggestShortName(name)) } : { name });
            }}
            className="w-full rounded-lg border border-brand-green bg-brand-charcoal px-4 py-3 text-lg text-brand-silver outline-none focus:border-brand-lime"
          />
          {draft.name && nameError && <span role="alert" className="mt-1 block text-sm text-brand-silver">{nameError.message}</span>}
        </label>

        <label className="block">
          <span className="mb-1.5 block font-display font-bold italic text-brand-silver">Kısaltma (3 harf)</span>
          <input
            value={draft.shortName}
            maxLength={3}
            placeholder="YLD"
            onChange={(e) => onChange(setShortName(e.target.value.toLocaleUpperCase("tr-TR")))}
            className="w-32 rounded-lg border border-brand-green bg-brand-charcoal px-4 py-3 text-lg font-bold uppercase tracking-widest text-brand-silver outline-none focus:border-brand-lime"
          />
          {draft.shortName && shortError && (
            <span role="alert" className="mt-1 block text-sm text-brand-silver">{shortError.message}</span>
          )}
        </label>

        <div>
          <h2 className="bolum-basligi mb-3 text-2xl">Logo</h2>
          <CrestEditor crest={draft.crest} text={draft.shortName} name={draft.name} onChange={setCrest} />
        </div>
      </div>

      <div className="order-first flex flex-col items-center gap-3 self-start rounded-2xl border border-brand-green/50 bg-brand-charcoal/60 p-6 md:sticky md:top-6 md:order-none">
        <ClubCrest crest={draft.crest} name={draft.name} size={150} />
        <p className="text-center font-display text-lg font-bold italic text-brand-silver">{draft.name || "Kulübün"}</p>
        <div role="group" className="flex gap-2" aria-label="Forma renkleri">
          <span className="size-5 rounded-full border border-brand-silver/20" style={{ backgroundColor: draft.primaryColor }} />
          <span className="size-5 rounded-full border border-brand-silver/20" style={{ backgroundColor: draft.secondaryColor }} />
        </div>
      </div>
    </div>
  );
}
