"use client";

// Sihirbazda bir oyuncunun görünümünü düzenler: ten, saç modeli, saç rengi, yüz, ayakkabı ve vesikalık foto.
import type { KitColors, PlayerAppearance } from "@futballion/shared";
import { useState, type ChangeEvent } from "react";
import { PlayerAvatar } from "./PlayerAvatar";
import { validatePhotoFile, type AvatarExtras } from "./lib/extras";
import { FACES, HAIR_COLORS, HAIR_STYLES, SHOES, SKIN_TONES, type Choice } from "./lib/options";
import { photoToDataUrl } from "./lib/photo";

function Swatches({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Choice[];
  value: number;
  onChange: (index: number) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-xs text-brand-silver">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o, i) => (
          <button
            key={o.value}
            type="button"
            title={o.label}
            aria-label={`${label}: ${o.label}`}
            aria-pressed={value === i}
            onClick={() => onChange(i)}
            className={`h-7 w-7 rounded-full border-2 ${value === i ? "border-brand-lime" : "border-brand-green/40 hover:border-brand-green"}`}
            style={{ backgroundColor: o.value }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Pills({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: number;
  onChange: (index: number) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-xs text-brand-silver">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o, i) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === i}
            onClick={() => onChange(i)}
            className={`rounded-md border px-2 py-1 text-xs ${
              value === i ? "border-brand-lime bg-brand-lime/10 text-brand-lime" : "border-brand-green/50 text-brand-silver hover:border-brand-green"
            }`}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function AppearanceEditor({
  appearance,
  extras,
  kit,
  shirtNumber,
  onAppearanceChange,
  onShoeChange,
  onPhotoChange,
}: {
  appearance: PlayerAppearance;
  extras: AvatarExtras;
  kit?: KitColors;
  shirtNumber?: number;
  onAppearanceChange: (appearance: PlayerAppearance) => void;
  onShoeChange: (shoe: number) => void;
  /** Fotoğraf kaydedilemezse (depo dolu) false döner. */
  onPhotoChange: (photo: string | null) => boolean;
}) {
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<PlayerAppearance>) => onAppearanceChange({ ...appearance, ...patch });

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const error = validatePhotoFile(file);
    if (error) {
      setPhotoError(error);
      return;
    }
    setBusy(true);
    try {
      const ok = onPhotoChange(await photoToDataUrl(file));
      setPhotoError(ok ? null : "Tarayıcı deposu doldu; fotoğraf kaydedilemedi. Bazı fotoğrafları kaldırıp tekrar dene.");
    } catch {
      setPhotoError("Fotoğraf işlenemedi. Başka bir dosya dene.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4 border-t border-brand-green/30 pt-3 sm:grid-cols-[8rem_1fr]">
      <div className="flex justify-center">
        <PlayerAvatar
          appearance={appearance}
          kit={kit}
          shoe={extras.shoe}
          photo={extras.photo}
          shirtNumber={shirtNumber}
          size={150}
        />
      </div>
      <div className="space-y-3">
        <Swatches label="Ten" options={SKIN_TONES} value={appearance.skinTone} onChange={(i) => set({ skinTone: i })} />
        <Pills label="Saç modeli" options={HAIR_STYLES} value={appearance.hairStyle} onChange={(i) => set({ hairStyle: i })} />
        <Swatches label="Saç rengi" options={HAIR_COLORS} value={appearance.hairColor} onChange={(i) => set({ hairColor: i })} />
        <Pills label="Yüz" options={FACES} value={appearance.face} onChange={(i) => set({ face: i })} />
        <Swatches label="Ayakkabı" options={SHOES} value={extras.shoe} onChange={onShoeChange} />

        <fieldset>
          <legend className="mb-1 text-xs text-brand-silver">Vesikalık foto (isteğe bağlı)</legend>
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-md border border-brand-green/60 px-3 py-1.5 text-xs text-brand-silver hover:border-brand-lime">
              {busy ? "Yükleniyor…" : extras.photo ? "Fotoğrafı değiştir" : "Fotoğraf yükle"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={upload} disabled={busy} />
            </label>
            {extras.photo && (
              <button
                type="button"
                onClick={() => {
                  onPhotoChange(null);
                  setPhotoError(null);
                }}
                className="rounded-md border border-brand-silver/40 px-3 py-1.5 text-xs text-brand-silver hover:bg-brand-silver/10"
              >
                Fotoğrafı kaldır
              </button>
            )}
          </div>
          <p className="mt-1 text-[0.6875rem] text-brand-silver/70">
            Kendi fotoğrafını veya izni olan bir arkadaşının fotoğrafını yükle. Fotoğraf kareye kırpılıp küçültülür ve sadece bu
            tarayıcıda saklanır.
          </p>
          {photoError && (
            <p role="alert" className="mt-1 text-xs text-brand-silver">
              {photoError}
            </p>
          )}
        </fieldset>
      </div>
    </div>
  );
}
