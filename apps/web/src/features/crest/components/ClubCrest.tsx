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

/** Basit, geometrik simgeler; 24×24 alanda çizilir. */
function SymbolGlyph({ symbol, color, detail }: { symbol: CrestSymbol; color: string; detail: string }): ReactNode {
  switch (symbol) {
    case "none":
      return null;
    case "star":
      return <path d="m12 2 2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.2l-6.2 3.7 1.6-7L2 9.2l7.1-.6Z" fill={color} />;
    case "crown":
      return (
        <g fill={color}>
          <path d="M2 17h20l-1.5-11-5 5L12 3 8.5 11l-5-5Z" />
          <rect x="2" y="18.5" width="20" height="3" rx="1" />
        </g>
      );
    case "ball":
      return (
        <g>
          <circle cx="12" cy="12" r="10" fill={color} />
          <path d="m12 7.5 4.3 3.1-1.6 5h-5.4l-1.6-5Z" fill={detail} />
          <path d="M12 7.5V2.2M16.3 10.6l4.9-1.7M14.7 15.6l3 4.2M9.3 15.6l-3 4.2M7.7 10.6 2.8 8.9" stroke={detail} strokeWidth="1.2" />
        </g>
      );
    case "lightning":
      return <path d="M14 1 4 14h7l-2 9 11-14h-7.5Z" fill={color} />;
    case "anchor":
      return (
        <g fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round">
          <circle cx="12" cy="4.5" r="2.5" />
          <path d="M12 7v15M7 11h10M3.5 14.5C4.5 19 8 22 12 22s7.5-3 8.5-7.5" />
        </g>
      );
    case "lion":
      return (
        <g>
          <path
            d="m12 1 2.3 3 3.5-1.2.4 3.7 3.6 1-1.6 3.4 2.2 3-3.4 1.5.2 3.7-3.7-.5-1.7 3.3L12 20l-1.8 2.9-1.7-3.3-3.7.5.2-3.7L1.6 15l2.2-3-1.6-3.4 3.6-1 .4-3.7 3.5 1.2Z"
            fill={color}
          />
          <circle cx="12" cy="12" r="5.6" fill={detail} />
          <circle cx="10" cy="11" r="0.9" fill={color} />
          <circle cx="14" cy="11" r="0.9" fill={color} />
          <path d="M10.6 13.8h2.8L12 15.4Z" fill={color} />
        </g>
      );
    case "eagle":
      return (
        <g fill={color}>
          <path d="M12 7 1 4.5l4 4.2-2.6.6 4.4 2.4-1.8 1.4 5.4.6L12 22l1.6-8.3 5.4-.6-1.8-1.4 4.4-2.4-2.6-.6 4-4.2Z" />
          <circle cx="12" cy="5" r="2.6" />
          <path d="m14.4 5 2.4.8-2.4.8Z" />
        </g>
      );
    case "wolf":
      return (
        <g>
          <path d="M3.5 2 9 7.5h6L20.5 2 20 12l-8 10-8-10Z" fill={color} />
          <path d="m8 11 2.5 1.2L8.5 13Zm8 0-2.5 1.2 2 .8Z" fill={detail} />
          <path d="M10.5 17h3L12 19Z" fill={detail} />
        </g>
      );
    case "bull":
      return (
        <g>
          <path d="M1.5 3.5C2.5 8 5 9.5 7.5 9h9C19 9.5 21.5 8 22.5 3.5c.5 5-1.5 8.5-5 9L15.5 21h-7l-2-8.5c-3.5-.5-5.5-4-5-9Z" fill={color} />
          <circle cx="10" cy="17.5" r="0.9" fill={detail} />
          <circle cx="14" cy="17.5" r="0.9" fill={detail} />
          <path d="M9.5 12.5h1.5m3 0h1.5" stroke={detail} strokeWidth="1.4" strokeLinecap="round" />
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
