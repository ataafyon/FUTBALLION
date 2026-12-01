import React from "react";

export function EnergyValue({ condition }: { condition: number }) {
  const value = Math.round(condition);
  return (
    <span role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="inline-flex items-center gap-1 tabular-nums" aria-label={`Enerji %${value}`} title={`Enerji %${value}`}>
      <span aria-hidden="true" className="h-1.5 w-10 overflow-hidden rounded-full bg-brand-silver/30">
        <span className="block h-full rounded-full bg-brand-green" style={{ width: `${value}%` }} />
      </span>
      <span>%{value}</span>
    </span>
  );
}
