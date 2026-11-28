import { POSITION_LABELS, POSITIONS, type DesignedCrest } from "@futballion/shared";
import Image from "next/image";
import Link from "next/link";
import "@/features/layout/stadium-theme.css";
import type { ReactNode } from "react";
import { ClubCrest } from "@/features/crest/components/ClubCrest";
import {
  CREST_SHAPES,
  PATTERN_LABELS,
  SHAPE_LABELS,
  SYMBOL_LABELS,
} from "@/features/crest/lib/options";
import styles from "./Showcase.module.css";

const sections = {
  renkler: "Renk paleti",
  tipografi: "Yazı tipleri",
  butonlar: "Butonlar",
  armalar: "Kulüp armaları",
  rozetler: "Mevki rozetleri",
  ilerleme: "İlerleme çubukları",
};

const palette = [
  { name: "Koyu yeşil", hex: "#0B3D2E", swatch: "bg-brand-deep" },
  { name: "Yeşil", hex: "#1F7A4E", swatch: "bg-brand-green" },
  { name: "Limon yeşili", hex: "#A6FF4D", swatch: "bg-brand-lime" },
  { name: "Altın", hex: "#D4AF37", swatch: "bg-brand-gold" },
  { name: "Gümüş", hex: "#C9D1D9", swatch: "bg-brand-silver" },
  { name: "Kömür", hex: "#0E0F14", swatch: "bg-brand-charcoal" },
];

const crestVariants = [
  { pattern: "solid", symbol: "lion" },
  { pattern: "stripes", symbol: "ball" },
  { pattern: "diagonal", symbol: "lightning" },
] as const satisfies readonly Pick<DesignedCrest, "pattern" | "symbol">[];

const progressExamples = [
  { label: "Antrenman", value: 25 },
  { label: "Tesis geliştirme", value: 50 },
  { label: "Kondisyon", value: 85 },
];

function Section({ id, children }: { id: keyof typeof sections; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-baslik`} className="scroll-mt-6 rounded-2xl border border-brand-green/60 bg-brand-deep p-5 sm:p-7">
      <h2 id={`${id}-baslik`} className="mb-5 font-display text-2xl font-extrabold italic">
        {sections[id]}
      </h2>
      {children}
    </section>
  );
}

export function Showcase() {
  return (
    <main className="oyun-sahne flex-1 space-y-6 px-4 py-10 *:mx-auto *:max-w-5xl text-brand-silver sm:px-8 sm:py-16">
      <header className="rounded-2xl border border-brand-green/60 bg-brand-deep p-5 sm:p-7">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-display text-lg font-extrabold italic hover:text-brand-lime focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-lime">
          <Image src="/brand/arma.webp" alt="" width={268} height={283} className="h-12 w-auto" />
          FUTBALLION
        </Link>
        <h1 className="mt-4 font-display text-4xl font-extrabold italic sm:text-6xl">Bileşen vitrini</h1>
        <nav aria-label="Vitrin bölümleri" className="mt-6">
          <ul className="flex flex-wrap gap-2">
            {Object.entries(sections).map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="inline-block rounded-lg border border-brand-green/60 px-3 py-2 text-sm hover:text-brand-lime focus-visible:outline-brand-lime">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <Section id="renkler">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {palette.map(({ name, hex, swatch }) => (
            <li key={hex} className="overflow-hidden rounded-xl border border-brand-green/60">
              <div aria-hidden="true" className={`h-16 border-b border-brand-green/60 ${swatch}`} />
              <div className="px-3 py-2">
                <p className="text-sm font-semibold">{name}</p>
                <code className="text-xs">{hex}</code>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="tipografi">
        <dl className="grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-sm">Exo 2 · Başlık</dt>
            <dd className="mt-2 font-display text-2xl font-extrabold italic">Eşit başla. Efsane bitir.</dd>
          </div>
          <div>
            <dt className="text-sm">Geist · Gövde metni</dt>
            <dd className="mt-2 font-sans text-lg">Takımını kur, kadronu seç ve sahaya çık.</dd>
          </div>
        </dl>
      </Section>

      <Section id="butonlar">
        <ul className="flex flex-wrap gap-4">
          <li className="rounded-lg bg-brand-lime px-5 py-2.5 font-display font-extrabold text-brand-charcoal">Ana buton</li>
          <li className="rounded-lg border border-brand-green bg-brand-charcoal px-5 py-2.5 font-display font-bold">İkincil buton</li>
          <li className="-skew-x-6 rounded-lg border border-brand-green bg-brand-deep px-5 py-2.5 font-display font-extrabold italic">Eğik buton</li>
        </ul>
      </Section>

      <Section id="armalar">
        <div className="grid gap-3 md:grid-cols-2">
          {CREST_SHAPES.map((shape) => (
            <div key={shape} className="rounded-xl border border-brand-green/60 bg-brand-charcoal p-3">
              <h3 className="mb-3 font-display font-bold">{SHAPE_LABELS[shape]}</h3>
              <div className="grid grid-cols-3 gap-2 text-center">
                {crestVariants.map(({ pattern, symbol }) => {
                  const variantLabel = `${PATTERN_LABELS[pattern]} · ${SYMBOL_LABELS[symbol]}`;
                  return (
                    <figure key={pattern}>
                      <ClubCrest
                        name={`${SHAPE_LABELS[shape]}, ${variantLabel}`}
                        size={60}
                        crest={{
                          type: "designed",
                          shape,
                          pattern,
                          symbol,
                          primaryColor: "var(--color-brand-deep)",
                          secondaryColor: "var(--color-brand-green)",
                          accentColor: "var(--color-brand-silver)",
                          text: "",
                        }}
                      />
                      <figcaption className="text-xs">{variantLabel}</figcaption>
                    </figure>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="rozetler">
        <ul className="flex flex-wrap gap-3">
          {POSITIONS.map((position) => (
            <li key={position} className="rounded-md border border-brand-green bg-brand-deep px-3 py-1 text-sm font-semibold">
              {POSITION_LABELS[position]}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="ilerleme">
        <ul className="max-w-lg space-y-4">
          {progressExamples.map(({ label, value }, index) => (
            <li key={label}>
              <div className="mb-1.5 flex justify-between gap-3 text-sm">
                <label htmlFor={`ilerleme-${index}`}>{label}</label>
                <span className="font-mono">%{value}</span>
              </div>
              <progress id={`ilerleme-${index}`} value={value} max={100} className={styles.progress} />
            </li>
          ))}
        </ul>
      </Section>
    </main>
  );
}
