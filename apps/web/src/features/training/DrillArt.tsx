import type { AttributeGroup } from "@futballion/shared";

/** Çalışma türünün saha çizimi: koniler, top ve koşu yolları. Yalnızca süs; ekran okuyucuya gizli. */
export function DrillArt({ focus }: { focus: AttributeGroup }) {
  return (
    <svg aria-hidden viewBox="0 0 320 180" className="block size-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="drill-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0e1f17" />
          <stop offset="1" stopColor="#0b3d2e" />
        </linearGradient>
        <radialGradient id="drill-light" cx="0.5" cy="0" r="0.8">
          <stop offset="0" stopColor="#a6ff4d" stopOpacity="0.25" />
          <stop offset="1" stopColor="#a6ff4d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="180" fill="url(#drill-sky)" />
      {Array.from({ length: 8 }, (_, index) => (
        <rect key={index} x={index * 40} y="40" width="20" height="140" fill="#1f7a4e" opacity="0.35" />
      ))}
      <rect width="320" height="180" fill="url(#drill-light)" />
      <g stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.2" fill="none">
        <rect x="12" y="44" width="296" height="128" rx="2" />
        <line x1="160" y1="44" x2="160" y2="172" />
        <circle cx="160" cy="108" r="22" />
      </g>
      <Drill focus={focus} />
    </svg>
  );
}

function Cone({ x, y }: { x: number; y: number }) {
  return <path d={`M${x - 5} ${y} L${x} ${y - 11} L${x + 5} ${y} Z`} fill="#f97316" stroke="#7c2d12" strokeWidth="0.8" />;
}

function Ball({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r="6" fill="#ffffff" stroke="#0e0f14" strokeWidth="1" />
      <path d={`M${x} ${y - 2.5} l2.4 1.7 -0.9 2.8 h-3 l-0.9 -2.8 Z`} fill="#0e0f14" />
    </g>
  );
}

function Path({ d }: { d: string }) {
  return <path d={d} fill="none" stroke="#a6ff4d" strokeWidth="2.4" strokeDasharray="6 5" strokeLinecap="round" />;
}

function Goal({ x }: { x: number }) {
  return <path d={`M${x} 88 h14 v40 h-14`} fill="none" stroke="#ffffff" strokeWidth="2" />;
}

function Drill({ focus }: { focus: AttributeGroup }) {
  switch (focus) {
    case "attack":
      return <>
        <Goal x={290} />
        {[70, 110, 150, 190].map((x, index) => <Cone key={x} x={x} y={index % 2 ? 96 : 124} />)}
        <Path d="M40 110 Q70 80 90 110 T130 110 T170 110 T210 110 Q250 108 286 104" />
        <Ball x={40} y={110} />
      </>;
    case "defense":
      return <>
        {[70, 110, 150, 190, 230].map((x) => <Cone key={x} x={x} y={80} />)}
        {[90, 130, 170, 210].map((x) => <Cone key={x} x={x} y={146} />)}
        <Path d="M60 136 L120 96 L180 136 L240 96" />
        <Ball x={240} y={96} />
      </>;
    case "physical":
      return <>
        {[60, 100, 140, 180, 220, 260].map((x, index) => <Cone key={x} x={x} y={index % 2 ? 90 : 132} />)}
        <Path d="M40 132 L60 90 L100 132 L140 90 L180 132 L220 90 L260 132 L290 100" />
      </>;
    case "mental":
      return <>
        {[[90, 80], [90, 136], [160, 108], [230, 80], [230, 136]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="8" fill="none" stroke="#a6ff4d" strokeWidth="2.4" />
        ))}
        {[[125, 92], [195, 124]].map(([x, y]) => (
          <path key={`${x}-${y}`} d={`M${x - 6} ${y - 6} l12 12 m0 -12 l-12 12`} stroke="#ffffff" strokeWidth="2.4" />
        ))}
        <Path d="M98 84 L152 104 M168 112 L222 132" />
        <Ball x={160} y={108} />
      </>;
    case "goalkeeping":
      return <>
        <Goal x={22} />
        <Path d="M180 70 Q90 60 44 96" />
        <Path d="M200 150 Q110 150 44 122" />
        <Ball x={180} y={70} />
        <Ball x={200} y={150} />
        <circle cx="40" cy="108" r="7" fill="#a6ff4d" />
      </>;
  }
}

/** Çalışma türü kartlarındaki simgeler (24×24 çizgi). */
export const FOCUS_ICONS: Record<AttributeGroup, string> = {
  attack: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13 3 2-1 4h-4l-1-4 3-2Zm3 2 4-1m-11 1-4-1m6 8-2 3m6-3 2 3",
  defense: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Zm-3 9 2 2 4-4",
  physical: "M9 21h6M12 3l-6 18h12L12 3Zm-2.7 8h5.4m-6.6 4h7.8",
  mental: "M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z",
  goalkeeping: "M7 21v-9l-2-4a1.5 1.5 0 0 1 2.6-1.5L9 9V4a1.5 1.5 0 0 1 3 0v5V3a1.5 1.5 0 0 1 3 0v6V5a1.5 1.5 0 0 1 3 0v9c0 4-2.5 7-6 7H7Z",
};
