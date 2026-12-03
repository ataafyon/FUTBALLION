"use client";

import type { Crest, DesignedCrest } from "@futballion/shared";
import { useState, type ReactNode } from "react";
import {
  COLOR_LABELS,
  CREST_COLORS,
  CREST_PATTERNS,
  CREST_SHAPES,
  CREST_SYMBOLS,
  DEFAULT_CREST,
  PATTERN_LABELS,
  randomCrest,
  SHAPE_LABELS,
  SYMBOL_LABELS,
} from "../lib/options";
import { cropToSquareDataUrl, validateCrestFile } from "../lib/upload";
import { ClubCrest } from "./ClubCrest";

function OptionButton({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[0.7rem] italic ${
        active ? "border-brand-lime bg-brand-lime/10 text-brand-lime" : "border-brand-green/40 text-brand-silver hover:border-brand-green"
      }`}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  return (
    <fieldset>
      <legend className="bolum-basligi mb-2 text-base text-brand-silver">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {CREST_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`${label}: ${COLOR_LABELS[c]}`}
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={`size-7 rounded-md border-2 ${value === c ? "border-brand-lime" : "border-brand-green/30"}`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Logo editörü: tasarla (şekil, desen, simge, renkler) veya resim yükle.
 * `text` her zaman kulüp kısaltmasıdır; editör bunu değiştirmez.
 */
export function CrestEditor({
  crest,
  text,
  name,
  onChange,
}: {
  crest: Crest;
  text: string;
  name: string;
  onChange: (crest: Crest) => void;
}) {
  // Yükleme sekmesine geçip geri dönünce tasarım kaybolmasın.
  const [lastDesign, setLastDesign] = useState<DesignedCrest>(crest.type === "designed" ? crest : DEFAULT_CREST);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mode = crest.type;
  const design: DesignedCrest = crest.type === "designed" ? crest : lastDesign;

  function updateDesign(patch: Partial<DesignedCrest>) {
    const next = { ...design, ...patch, text };
    setLastDesign(next);
    onChange(next);
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    const error = validateCrestFile(file);
    setUploadError(error);
    if (error) return;
    setBusy(true);
    try {
      onChange({ type: "uploaded", url: await cropToSquareDataUrl(file) });
    } catch {
      setUploadError("Resim okunamadı. Başka bir dosya dene.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          type="button"
          aria-pressed={mode === "designed"}
          onClick={() => onChange({ ...design, text })}
          className={`rounded-lg px-4 py-2 font-display text-sm font-extrabold italic ${
            mode === "designed" ? "bg-brand-green text-brand-silver" : "border border-brand-green/50 text-brand-silver"
          }`}
        >
          Tasarla
        </button>
        <label
          className={`cursor-pointer rounded-lg px-4 py-2 font-display text-sm font-extrabold italic focus-within:outline focus-within:outline-brand-lime ${
            mode === "uploaded" ? "bg-brand-green text-brand-silver" : "border border-brand-green/50 text-brand-silver"
          }`}
        >
          Resim yükle
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>

      {mode === "uploaded" ? (
        <p className="text-sm text-brand-silver">
          Logon yüklendi ve kare olarak kırpıldı. Değiştirmek için tekrar &quot;Resim yükle&quot;ye bas; tasarıma dönmek için
          &quot;Tasarla&quot;ya bas.
        </p>
      ) : (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => updateDesign(randomCrest(Math.random, text))}
            className="rounded-lg border border-brand-lime/60 bg-brand-charcoal/50 px-4 py-2 font-display text-sm font-extrabold italic text-brand-lime shadow-[0_0_12px_-2px_var(--color-brand-lime)] hover:bg-brand-lime/10"
          >
            🎲 Rastgele
          </button>

          <div>
            <p className="bolum-basligi mb-2 text-base text-brand-silver">Şekil</p>
            <div className="grid grid-cols-5 gap-1.5">
              {CREST_SHAPES.map((shape) => (
                <OptionButton key={shape} active={design.shape === shape} label={SHAPE_LABELS[shape]} onClick={() => updateDesign({ shape })}>
                  <ClubCrest crest={{ ...design, shape, symbol: "none", text: "" }} name={SHAPE_LABELS[shape]} size={36} />
                </OptionButton>
              ))}
            </div>
          </div>

          <div>
            <p className="bolum-basligi mb-2 text-base text-brand-silver">Desen</p>
            <div className="grid grid-cols-6 gap-1.5">
              {CREST_PATTERNS.map((pattern) => (
                <OptionButton
                  key={pattern}
                  active={design.pattern === pattern}
                  label={PATTERN_LABELS[pattern]}
                  onClick={() => updateDesign({ pattern })}
                >
                  <ClubCrest crest={{ ...design, pattern, symbol: "none", text: "" }} name={PATTERN_LABELS[pattern]} size={32} />
                </OptionButton>
              ))}
            </div>
          </div>

          <div>
            <p className="bolum-basligi mb-2 text-base text-brand-silver">Simge</p>
            <div className="grid grid-cols-5 gap-1.5">
              {CREST_SYMBOLS.map((symbol) => (
                <OptionButton key={symbol} active={design.symbol === symbol} label={SYMBOL_LABELS[symbol]} onClick={() => updateDesign({ symbol })}>
                  <ClubCrest crest={{ ...design, symbol, text: "" }} name={SYMBOL_LABELS[symbol]} size={36} />
                </OptionButton>
              ))}
            </div>
          </div>

          <ColorRow label="Ana renk" value={design.primaryColor} onChange={(primaryColor) => updateDesign({ primaryColor })} />
          <ColorRow label="Desen rengi" value={design.secondaryColor} onChange={(secondaryColor) => updateDesign({ secondaryColor })} />
          <ColorRow label="Simge ve çerçeve" value={design.accentColor} onChange={(accentColor) => updateDesign({ accentColor })} />
        </div>
      )}

      {busy && <p className="text-sm text-brand-silver">Resim hazırlanıyor…</p>}
      {uploadError && <p role="alert" className="text-sm text-brand-silver">{uploadError}</p>}
      <p className="text-xs text-brand-silver/60">
        Gerçek bir kulübün logosunu veya uygunsuz bir resim kullanmak yasaktır; bildirilen logolar kaldırılır.
      </p>
      <span className="sr-only">{name}</span>
    </div>
  );
}
