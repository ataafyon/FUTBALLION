"use client";

import { useState } from "react";
import type { CharacterClip } from "../animation-clips";
import { triangleCount, type Lod } from "../base-mesh";
import { BODY_RANGE, type CharacterRole } from "../config";
import { characterGeometry } from "../factory";
import { angles, PreviewScene, type CameraCommand } from "./PreviewScene";
import { clipLabels, defaults, patterns, proportions, roles, withProportion, type PreviewConfiguration } from "./configuration";

const button = "rounded-md border border-brand-green px-2.5 py-1.5 hover:bg-brand-green focus-visible:outline-brand-lime aria-pressed:border-brand-lime aria-pressed:text-brand-lime";
const input = "w-full rounded-md border border-brand-green bg-brand-charcoal px-2 py-1.5 text-brand-silver";
const panel = "space-y-3 rounded-xl border border-brand-green/60 bg-brand-charcoal p-4";
const legend = "px-1 font-display font-bold text-brand-lime";

function options(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>);
}

export function CharacterPreview() {
  const [config, setConfig] = useState<PreviewConfiguration>(defaults);
  const [clip, setClip] = useState<CharacterClip>("idle");
  const [playing, setPlaying] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [skeleton, setSkeleton] = useState(false);
  const [orthographic, setOrthographic] = useState(false);
  const [command, setCommand] = useState<{ action: CameraCommand }>({ action: "3/4 ön" });
  const [lod, setLod] = useState<Lod>(0);
  const [exportStatus, setExportStatus] = useState<"idle" | "busy" | "error">("idle");

  async function download() {
    setExportStatus("busy");
    try {
      const { exportCharacterGlb } = await import("../export");
      const buffer = await exportCharacterGlb(config, lod);
      const url = URL.createObjectURL(new Blob([buffer], { type: "model/gltf-binary" }));
      const link = document.createElement("a");
      link.download = "oyuncu-figuru.glb";
      link.href = url;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportStatus("idle");
    } catch {
      setExportStatus("error");
    }
  }

  return (
    <div className="grid items-start gap-4 text-sm lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="space-y-4">
        <div data-testid="figure-preview" className="h-[min(62vh,36rem)] min-h-72 overflow-hidden rounded-xl border border-brand-green bg-linear-to-b from-brand-deep/40 to-brand-charcoal">
          <PreviewScene {...{ config, lod, clip, playing, wireframe, skeleton, orthographic, command }} />
        </div>
        <fieldset className={panel}>
          <legend className={legend}>Kamera</legend>
          <div role="group" aria-label="Kamera açısı" className="flex flex-wrap gap-2">
            {(Object.keys(angles) as (keyof typeof angles)[]).map((action) => (
              <button key={action} className={button} onClick={() => setCommand({ action })}>{action}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {(["Sola döndür", "Sağa döndür", "Yakınlaştır", "Uzaklaştır"] as const).map((action) => (
              <button key={action} className={button} onClick={() => setCommand({ action })}>{action}</button>
            ))}
            <button className={button} onClick={() => {
              setOrthographic(false);
              setCommand({ action: "3/4 ön" });
            }}>Kamerayı sıfırla</button>
          </div>
          <label className="block">Kamera türü
            <select className={input} value={String(orthographic)} onChange={(e) => {
              setCommand({ action: "3/4 ön" });
              setOrthographic(e.target.value === "true");
            }}>
              <option value="false">Perspektif</option><option value="true">Ortografik</option>
            </select>
          </label>
        </fieldset>
        <fieldset className={panel}>
          <legend className={legend}>Görünüm ve animasyon</legend>
          <div className="flex flex-wrap gap-2">
            <button className={button} aria-pressed={wireframe} onClick={() => setWireframe(!wireframe)}>Tel kafes</button>
            <button className={button} aria-pressed={skeleton} onClick={() => setSkeleton(!skeleton)}>İskelet</button>
            <button className={button} onClick={() => setPlaying(!playing)}>{playing ? "Duraklat" : "Oynat"}</button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label>Animasyon
              <select className={input} value={clip} onChange={(e) => setClip(e.target.value as CharacterClip)}>{options(clipLabels)}</select>
            </label>
            <label>Detay seviyesi (LOD)
              <select className={input} value={lod} onChange={(e) => setLod(Number(e.target.value) as Lod)}>
                <option value={0}>0 · Yüksek</option><option value={1}>1 · Orta</option><option value={2}>2 · Düşük</option>
              </select>
            </label>
          </div>
          <output className="block" aria-label="Üçgen sayısı">{triangleCount(characterGeometry(lod)).toLocaleString("tr-TR")} üçgen</output>
        </fieldset>
      </div>
      <div className="space-y-4">
        <fieldset className={panel}>
          <legend className={legend}>Karakter</legend>
          <div className="grid grid-cols-2 gap-3">
            {(Object.entries(proportions) as [keyof typeof proportions, string][]).map(([field, label]) => (
              <label key={field}>{label}
                <input className="block w-full accent-brand-lime" type="range" min={1 - BODY_RANGE} max={1 + BODY_RANGE}
                  step={0.01} value={config.body[field]}
                  onChange={(e) => setConfig(withProportion(config, field, e.target.valueAsNumber))} />
              </label>
            ))}
            <label>Rol<select className={input} value={config.role} onChange={(e) => setConfig({ ...config, role: e.target.value as CharacterRole })}>{options(roles)}</select></label>
            <label>Numara<input className={input} type="number" min={0} max={99} value={config.number ?? ""}
              onChange={(e) => setConfig({ ...config, number: e.target.value === "" ? undefined : Math.min(99, Math.max(0, Math.trunc(e.target.valueAsNumber))) })} /></label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={config.captain || config.role === "captain"}
              disabled={config.role === "captain"} onChange={(e) => setConfig({ ...config, captain: e.target.checked })} />Kaptan</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={config.goalkeeper || config.role === "goalkeeper"}
              disabled={config.role === "goalkeeper"} onChange={(e) => setConfig({ ...config, goalkeeper: e.target.checked })} />Kaleci</label>
          </div>
        </fieldset>
        <fieldset className={panel}>
          <legend className={legend}>Forma</legend>
          <div className="grid grid-cols-2 gap-3">
            {([["primary", "Birinci renk"], ["secondary", "İkinci renk"]] as const).map(([field, label]) => (
              <label key={field}>{label}<input className={input} type="color" value={config.kit[field]}
                onChange={(e) => setConfig({ ...config, kit: { ...config.kit, [field]: e.target.value } })} /></label>
            ))}
          </div>
          <label className="block">Desen<select className={input} value={config.kit.pattern}
            onChange={(e) => setConfig({ ...config, kit: { ...config.kit, pattern: e.target.value as keyof typeof patterns } })}>{options(patterns)}</select></label>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button className={button} onClick={() => { setConfig(defaults); setLod(0); }}>Karakteri sıfırla</button>
          <button className="rounded-md bg-brand-lime px-3 py-2 font-semibold text-brand-charcoal disabled:opacity-60"
            onClick={download} disabled={exportStatus === "busy"}>{exportStatus === "busy" ? "GLB hazırlanıyor…" : "GLB indir"}</button>
        </div>
        {exportStatus === "error" && <p role="alert">GLB hazırlanamadı. Tekrar deneyin.</p>}
      </div>
    </div>
  );
}
