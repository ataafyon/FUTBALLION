"use client";

import { parseQualityPreference, type QualityPreference } from "./quality";

const options = {
  auto: "Otomatik",
  low: "Düşük",
  medium: "Orta",
  high: "Yüksek",
  ultra: "Ultra",
  "2d": "2D",
} satisfies Record<QualityPreference, string>;

export function QualitySettings({
  preference,
  onChange,
}: {
  preference: QualityPreference;
  onChange: (preference: QualityPreference) => void;
}) {
  return (
    <label className="inline-flex flex-wrap items-center gap-2 text-brand-silver">
      <span className="font-display">Görüntü kalitesi</span>
      <select
        className="rounded-md bg-brand-deep px-3 py-2 text-brand-silver focus-visible:outline-brand-lime"
        value={preference}
        onChange={(event) => onChange(parseQualityPreference(event.currentTarget.value))}
      >
        {Object.entries(options).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  );
}
