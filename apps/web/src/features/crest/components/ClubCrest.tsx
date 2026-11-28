import type { Crest, CrestPattern, CrestShape, CrestSymbol, DesignedCrest } from "@futballion/shared";
import { useId, type ReactNode } from "react";

// Her yerde kulüp logosunu gösteren bileşen: tasarlanmış arma (SVG) veya yüklenen resim.
// Tüm çizimler 100×100'lük bir alanda yapılır.

const SHAPES: Record<CrestShape, string> = {
  shield: "M50 4 90 16v32c0 26-18 41-40 48C28 89 10 74 10 48V16Z",
  classic: "M12 8h76v42c0 26-18 40-38 46-20-6-38-20-38-46Z",
  round: "M50 6a44 44 0 1 1 0 88 44 44 0 0 1 0-88Z",
  diamond: "M50 4 94 50 50 96 6 50Z",
  hexagon: "M50 4 90 27v46L50 96 10 73V27Z",
};

function PatternLayer({ pattern, color }: { pattern: CrestPattern; color: string }) {
  switch (pattern) {
    case "solid":
      return null;
    case "stripes":
      return (
        <g fill={color}>
          {[10, 30, 50, 70, 90].map((x) => (
            <rect key={x} x={x - 5} y="0" width="10" height="100" />
          ))}
        </g>
      );
    case "hoops":
      return (
        <g fill={color}>
          {[18, 42, 66, 90].map((y) => (
            <rect key={y} x="0" y={y - 6} width="100" height="12" />
          ))}
        </g>
      );
    case "diagonal":
      return <path d="M-10 78 78-10l22 22-88 88Z" fill={color} />;
    case "halves":
      return <rect x="50" y="0" width="50" height="100" fill={color} />;
    case "chevron":
      return <path d="M0 38 50 66 100 38v22L50 88 0 60Z" fill={color} />;
  }
}

// --- Simge yardımcıları: tekrar eden şekiller bir kez hesaplanır (24×24 alan) ---

const r2 = (n: number) => Math.round(n * 100) / 100;
const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [r2(cx + r * Math.cos(a)), r2(cy + r * Math.sin(a))] as const;
};

/** Aslan yelesi: dışa doğru kıvrılan 14 tutam. */
const LION_MANE = (() => {
  const cx = 12;
  const cy = 12.6;
  const tufts = 14;
  let d = "";
  for (let i = 0; i < tufts; i++) {
    const start = -90 + (360 / tufts) * i;
    const [ix, iy] = polar(cx, cy, 8, start);
    const [tx, ty] = polar(cx, cy, 11.4, start + (360 / tufts) * 0.65);
    const [cx1, cy1] = polar(cx, cy, 11.6, start + (360 / tufts) * 0.15);
    d += `${i === 0 ? "M" : "L"}${ix} ${iy}Q${cx1} ${cy1} ${tx} ${ty}`;
  }
  return `${d}Z`;
})();

/** Top: ortadaki beşgen ve kenardaki beş yama. */
const BALL_CENTER = Array.from({ length: 5 }, (_, i) => polar(12, 12, 3.6, -90 + 72 * i)).map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("") + "Z";
/** Kenar yamaları beşgenin köşeleri arasına (36° kaydırılmış) yerleşir. */
const BALL_PATCHES = Array.from({ length: 5 }, (_, i) => {
  const a = -54 + 72 * i;
  const pts = [polar(12, 12, 6.6, a - 13), polar(12, 12, 6.6, a + 13), polar(12, 12, 9.2, a + 19), polar(12, 12, 9.2, a - 19)];
  return pts.map(([x, y], j) => `${j ? "L" : "M"}${x} ${y}`).join("") + "Z";
}).join("");
/** Dikişler: beşgenin her köşesinden dışarı tek çizgi. */
const BALL_SEAMS = Array.from({ length: 5 }, (_, i) => {
  const a = -90 + 72 * i;
  const [x1, y1] = polar(12, 12, 3.6, a);
  const [x2, y2] = polar(12, 12, 10.6, a);
  return `M${x1} ${y1}L${x2} ${y2}`;
}).join("");

/**
 * Sade, tek renkli simgeler (renk + detay rengi); 24×24 alanda çizilir.
 * 36px'te de okunur kalsın diye kalın ana hatlar, ince detaylar kullanılır.
 * Gerçek kulüp armalarını taklit etmez.
 */
function SymbolGlyph({ symbol, color, detail }: { symbol: CrestSymbol; color: string; detail: string }): ReactNode {
  switch (symbol) {
    case "none":
      return null;
    case "star":
      return (
        <g>
          <path d="m12 1.2 3.2 6.9 7.5.8-5.6 5.1 1.6 7.4L12 17.6l-6.7 3.8 1.6-7.4-5.6-5.1 7.5-.8Z" fill={color} />
          <path d="M12 1.2v16.4M22.7 8.9 12 13.4M18.7 21.4 12 13.4M5.3 21.4 12 13.4M1.3 8.9 12 13.4" stroke={detail} strokeWidth="0.7" strokeOpacity="0.55" />
        </g>
      );
    case "crown":
      return (
        <g>
          <path d="M3 18.2 1.8 8.4l5.3 4.3L12 4.6l4.9 8.1 5.3-4.3L21 18.2Z" fill={color} />
          <circle cx="1.9" cy="7.4" r="1.5" fill={color} />
          <circle cx="12" cy="3.4" r="1.6" fill={color} />
          <circle cx="22.1" cy="7.4" r="1.5" fill={color} />
          <rect x="2.6" y="19.2" width="18.8" height="2.8" rx="0.8" fill={color} />
          <path d="M4.6 16.2q7.4-2.6 14.8 0" fill="none" stroke={detail} strokeWidth="0.9" strokeLinecap="round" />
          <circle cx="7.6" cy="20.6" r="0.75" fill={detail} />
          <circle cx="12" cy="20.6" r="0.9" fill={detail} />
          <circle cx="16.4" cy="20.6" r="0.75" fill={detail} />
        </g>
      );
    case "ball":
      return (
        <g>
          <circle cx="12" cy="12" r="10.6" fill={color} />
          <path d={BALL_CENTER} fill={detail} />
          <path d={BALL_PATCHES} fill={detail} />
          <path d={BALL_SEAMS} stroke={detail} strokeWidth="0.9" strokeLinecap="round" />
        </g>
      );
    case "lightning":
      return (
        <g>
          <path d="M15 .8 3.6 13.6h6.6L8 23.2 20.4 9.4h-6.8Z" fill={color} />
          <path d="M13.2 4.2 6.8 11.8h4.4" fill="none" stroke={detail} strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.6" />
        </g>
      );
    case "anchor":
      return (
        <g>
          <g fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round">
            <circle cx="12" cy="3.6" r="2.1" />
            <path d="M12 5.8v15.6M6.8 9.2h10.4M4.4 14.2c.9 4.4 4 7.2 7.6 7.2s6.7-2.8 7.6-7.2" />
          </g>
          <path d="M1.8 15.9 4.1 11.6l2.6 4ZM22.2 15.9l-2.3-4.3-2.6 4Z" fill={color} />
        </g>
      );
    case "lion":
      return (
        <g>
          <path d={LION_MANE} fill={color} />
          {/* Kulaklar */}
          <circle cx="8.2" cy="7.4" r="1.6" fill={detail} />
          <circle cx="15.8" cy="7.4" r="1.6" fill={detail} />
          {/* Yüz */}
          <path d="M12 6.4c3.1 0 5.2 2.3 5.2 5.4 0 3.7-2.5 6.5-5.2 7.6-2.7-1.1-5.2-3.9-5.2-7.6 0-3.1 2.1-5.4 5.2-5.4Z" fill={detail} />
          {/* Kaşlar, gözler, burun ve ağız */}
          <path d="M8.7 10.1l2.3.8M15.3 10.1l-2.3.8" stroke={color} strokeWidth="0.9" strokeLinecap="round" />
          <path d="M9.2 11.6l1.9.5-1.7.6ZM14.8 11.6l-1.9.5 1.7.6Z" fill={color} />
          <path d="M10.5 14.1h3L12 15.8Z" fill={color} />
          <path d="M12 15.8v1M10.6 17.2q1.4 1 2.8 0" fill="none" stroke={color} strokeWidth="0.8" strokeLinecap="round" />
        </g>
      );
    case "eagle":
      return (
        <g>
          <path
            d="M12 8.2C9 5.2 5.4 4.1 1.2 4.6c1.2 1 1.9 2 2.1 3-.9-.1-1.7.1-2.4.6 1.3.6 2.2 1.4 2.7 2.4-.8.1-1.5.5-2 1.1 2.5 0 4.5.7 6.1 2.2l.6 4.3L12 22.6l3.7-4.4.6-4.3c1.6-1.5 3.6-2.2 6.1-2.2-.5-.6-1.2-1-2-1.1.5-1 1.4-1.8 2.7-2.4-.7-.5-1.5-.7-2.4-.6.2-1 .9-2 2.1-3-4.2-.5-7.8.6-10.8 3.6Z"
            fill={color}
          />
          <circle cx="12" cy="5.6" r="2.4" fill={color} />
          <path d="m13.9 5.1 2.7 1.1-2.5 1.1Z" fill={color} />
          <circle cx="12.7" cy="5.1" r="0.55" fill={detail} />
          {/* Kanat tüyleri ve kuyruk */}
          <path d="M3.6 8.2 8 10.2M3.4 10.9l4.7.9M20.4 8.2 16 10.2M20.6 10.9l-4.7.9M10.6 17.4 12 20.6l1.4-3.2" fill="none" stroke={detail} strokeWidth="0.85" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "wolf":
      return (
        <g>
          <path d="M3.6 2.2 8.2 6.8h7.6l4.6-4.6.7 7.4-2.2 3.5.6 2.7-3.6 3.2L12 22.4 8.1 19 4.5 15.8l.6-2.7-2.2-3.5Z" fill={color} />
          {/* Kulak içleri */}
          <path d="M5.6 5.2 7.9 7.6 6.2 8.5ZM18.4 5.2l-2.3 2.4 1.7.9Z" fill={detail} />
          {/* Gözler */}
          <path d="M7.9 11.1l2.8.9-2.3.8ZM16.1 11.1l-2.8.9 2.3.8Z" fill={detail} />
          {/* Burun köprüsü, burun ve yanak tüyleri */}
          <path d="M12 12.2v3.6M5.4 13.6l2.2.7M18.6 13.6l-2.2.7" stroke={detail} strokeWidth="0.85" strokeLinecap="round" />
          <path d="M10.5 16.6h3L12 18.5Z" fill={detail} />
        </g>
      );
    case "bull":
      return (
        <g>
          <path
            d="M1.8 3.6c.6 3.4 2.8 5.5 5.7 5.8h9c2.9-.3 5.1-2.4 5.7-5.8.9 4-.5 7.6-3.7 8.8l-.9 2.4c-.4 3.9-2.5 6.7-5.6 7.3-3.1-.6-5.2-3.4-5.6-7.3l-.9-2.4C2.3 11.2.9 7.6 1.8 3.6Z"
            fill={color}
          />
          {/* Gözler */}
          <path d="M8.3 12.2l2.3.6-2.1.7ZM15.7 12.2l-2.3.6 2.1.7Z" fill={detail} />
          {/* Burun */}
          <path d="M9 17.4c0-1.4 1.3-2.1 3-2.1s3 .7 3 2.1-1.4 2.7-3 2.7-3-1.3-3-2.7Z" fill={detail} />
          <circle cx="10.8" cy="17.6" r="0.6" fill={color} />
          <circle cx="13.2" cy="17.6" r="0.6" fill={color} />
        </g>
      );
  }
}

function DesignedCrestSvg({ crest, label }: { crest: DesignedCrest; label: string }) {
  const clipId = useId();
  const hasSymbol = crest.symbol !== "none";
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={label} className="size-full">
      <defs>
        <clipPath id={clipId}>
          <path d={SHAPES[crest.shape]} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="100" height="100" fill={crest.primaryColor} />
        <PatternLayer pattern={crest.pattern} color={crest.secondaryColor} />
      </g>
      <path d={SHAPES[crest.shape]} fill="none" stroke={crest.accentColor} strokeWidth="4" strokeLinejoin="round" />
      {hasSymbol && (
        <g transform="translate(30 22) scale(1.67)">
          <SymbolGlyph symbol={crest.symbol} color={crest.accentColor} detail={crest.primaryColor} />
        </g>
      )}
      {crest.text && (
        <text
          x="50"
          y={hasSymbol ? 80 : 60}
          textAnchor="middle"
          fontSize={hasSymbol ? 13 : 24}
          fontWeight="800"
          fontStyle="italic"
          fill={crest.accentColor}
          stroke={crest.primaryColor}
          strokeWidth={hasSymbol ? 2.5 : 3}
          paintOrder="stroke"
          style={{ fontFamily: "var(--font-exo2), sans-serif" }}
        >
          {crest.text}
        </text>
      )}
    </svg>
  );
}

export function ClubCrest({ crest, name, size = 96 }: { crest: Crest; name: string; size?: number }) {
  const label = `${name || "Kulüp"} logosu`;
  return (
    <span className="inline-block shrink-0" style={{ width: size, height: size }}>
      {crest.type === "designed" ? (
        <DesignedCrestSvg crest={crest} label={label} />
      ) : (
        // Yüklenen logolar tarayıcıda küçültülmüş veri adresi olduğu için next/image gerekmez.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={crest.url} alt={label} className="size-full rounded-xl object-cover" />
      )}
    </span>
  );
}
