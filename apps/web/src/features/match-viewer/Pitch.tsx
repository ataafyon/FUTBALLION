import type { BallPosition } from "./lib/timeline";

const zoneX = { defense: 108, midfield: 320, attack: 532 };
const laneY = { left: 78, center: 180, right: 282 };
const players = [[60, 180], [132, 72], [132, 144], [132, 216], [132, 288],
  [206, 86], [206, 180], [206, 274], [272, 110], [272, 180], [272, 250]];

export function Pitch({ ball, goal, duration }: {
  ball: BallPosition;
  goal: boolean;
  duration: number;
}) {
  const x = ball.side === "home" ? zoneX[ball.zone] : 640 - zoneX[ball.zone];
  const y = ball.side === "home" ? laneY[ball.lane] : 360 - laneY[ball.lane];

  return (
    <svg
      viewBox="0 0 640 360"
      aria-hidden="true"
      className="mx-auto block w-full [@media(orientation:landscape)_and_(max-height:500px)]:max-h-[max(5rem,calc(100dvh-15rem-env(safe-area-inset-top)-env(safe-area-inset-bottom)))]"
    >
      <rect x="22" y="18" width="596" height="324" rx="9" className="fill-brand-deep" />
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={i} x={34 + 96 * i} y="29" width="48" height="302" className="fill-brand-green/45" />
      ))}
      <g fill="none" strokeWidth="2" className="stroke-brand-silver/75">
        <rect x="34" y="29" width="572" height="302" />
        <path d="M320 29V331 M34 154H20V206H34 M606 154H620V206H606" />
        <circle cx="320" cy="180" r="44" />
        <path d="M34 99H122V261H34 M606 99H518V261H606 M34 145H65V215H34 M606 145H575V215H606" />
        <path d="M122 148Q152 180 122 212 M518 148Q488 180 518 212" />
      </g>
      <g className="fill-brand-silver/75">
        {[94, 320, 546].map((spot) => <circle key={spot} cx={spot} cy="180" r="2.5" />)}
      </g>
      <g strokeWidth="2" className="stroke-brand-charcoal">
        {players.map(([px, py]) => (
          <circle key={`${px}-${py}`} cx={px} cy={py} r="6" className="fill-brand-lime" />
        ))}
        {players.map(([px, py]) => (
          <circle key={`${px}-${py}`} cx={640 - px} cy={360 - py} r="6" className="fill-brand-silver" />
        ))}
      </g>
      <g
        style={{ transform: `translate(${x}px, ${y}px)`, transitionDuration: `${duration}ms` }}
        className="motion-safe:transition-transform motion-safe:ease-out"
      >
        <circle r="9" strokeWidth="2" className="fill-brand-silver stroke-brand-charcoal" />
        <circle r="3" className="fill-brand-charcoal" />
      </g>
      {goal && (
        <g>
          <rect x="216" y="136" width="208" height="88" rx="14" className="fill-brand-charcoal/90" />
          <text x="320" y="201" textAnchor="middle" className="fill-brand-lime font-display text-6xl font-extrabold italic">
            GOL!
          </text>
        </g>
      )}
    </svg>
  );
}
