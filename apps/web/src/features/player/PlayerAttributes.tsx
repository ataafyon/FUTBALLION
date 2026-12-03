import {
  ATTRIBUTE_GROUPS,
  ATTRIBUTE_LABELS,
  ATTRIBUTE_MAX,
  type PlayerAttributes as Attributes,
} from "@futballion/shared";
import { groupAverages } from "../squad/lib/squad";
import { shownAttribute } from "./lib/display";
import { radarPoints } from "./lib/radar";

const groupIds = Object.keys(ATTRIBUTE_GROUPS) as (keyof typeof ATTRIBUTE_GROUPS)[];
const keys = groupIds.flatMap((groupId) => ATTRIBUTE_GROUPS[groupId].attributes);
const center = 150;
const radius = 115;

function polygon(points: ReturnType<typeof radarPoints>) {
  return points.map(({ x, y }) => `${x},${y}`).join(" ");
}

function ringPoints(value: number, ringRadius = radius) {
  return radarPoints(keys.map(() => value), center, ringRadius);
}

function AttributeRadar({ attributes }: { attributes: Attributes }) {
  const axes = ringPoints(ATTRIBUTE_MAX);
  const labels = ringPoints(ATTRIBUTE_MAX, radius + 17);
  const values = radarPoints(keys.map((key) => attributes[key]), center, radius);

  return (
    <figure className="min-w-0 self-start rounded-xl bg-brand-charcoal p-3">
      <svg viewBox="0 0 300 300" role="img" aria-label={`${keys.length} oyuncu özelliğinin radar grafiği`} className="mx-auto w-full max-w-sm">
        {[25, 50, 75, ATTRIBUTE_MAX].map((value) => (
          <polygon key={value} points={polygon(ringPoints(value))} className="fill-none stroke-brand-green/70" />
        ))}
        {axes.map(({ x, y }, index) => (
          <line key={keys[index]} x1={center} y1={center} x2={x} y2={y} className="stroke-brand-green/60" />
        ))}
        <polygon points={polygon(values)} className="fill-brand-lime/20 stroke-brand-lime" strokeWidth={2} />
        {values.map(({ x, y }, index) => (
          <circle key={keys[index]} cx={x} cy={y} r={2} className="fill-brand-lime">
            <title>{ATTRIBUTE_LABELS[keys[index]]} · {shownAttribute(attributes[keys[index]])}</title>
          </circle>
        ))}
        {labels.map(({ x, y }, index) => (
          <text key={keys[index]} x={x} y={y} textAnchor="middle" dominantBaseline="central" className="fill-brand-silver font-mono text-xs">
            {index + 1}
          </text>
        ))}
      </svg>
      <figcaption className="text-center text-xs text-brand-silver">
        Eksen numaraları listedeki özellikleri gösterir. Halkalar 25, 50, 75 ve {ATTRIBUTE_MAX} puandır.
      </figcaption>
    </figure>
  );
}

export function PlayerAttributes({ attributes }: { attributes: Attributes }) {
  const averages = groupAverages(attributes);

  return (
    <section className="rounded-2xl border border-brand-green/60 bg-brand-deep/40 p-4 sm:p-6">
      <h2 className="mb-4 font-display text-2xl font-bold italic">Özellikler</h2>
      <div className="grid gap-6 md:grid-cols-2">
        <AttributeRadar attributes={attributes} />
        <div className="grid content-start gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
          {groupIds.map((groupId) => {
            const { label, attributes: groupKeys } = ATTRIBUTE_GROUPS[groupId];
            const average = averages[groupId];

            return (
              <div key={groupId} className="rounded-xl border border-brand-green/60 bg-brand-charcoal p-3">
                <h3 className="flex flex-wrap items-baseline justify-between gap-x-2 font-display font-bold italic">
                  {label}
                  <span className="text-xs font-normal not-italic text-brand-silver">Ortalama {average}</span>
                </h3>
                <div className="my-2 h-2 overflow-hidden rounded-full bg-brand-deep" aria-hidden="true">
                  <div className="h-full rounded-full bg-brand-lime" style={{ width: `${(average / ATTRIBUTE_MAX) * 100}%` }} />
                </div>
                <ul className="space-y-2">
                  {groupKeys.map((key) => (
                    <li key={key}>
                      <div className="flex items-baseline gap-2 text-xs">
                        <span className="font-mono text-brand-silver/80">{keys.indexOf(key) + 1}</span>
                        <span className="min-w-0 flex-1">{ATTRIBUTE_LABELS[key]}</span>
                        <span className="font-mono">{shownAttribute(attributes[key])}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-brand-deep" aria-hidden="true">
                        <div className="h-full rounded-full bg-brand-green" style={{ width: `${(attributes[key] / ATTRIBUTE_MAX) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
