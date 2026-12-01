// Maç raporu "Analiz" sekmesi (GEL-05). Yalnızca sahaya yansıyan olgular; öneri cümlesi yok.
import type { AnalysisSide, MatchAnalysis } from "@futballion/shared";
import {
  BAND_NAMES, LANE_NAMES, corridorRows, formatThreat, heatmapRows, roleFitRows, strongestZones, topThreats,
} from "../lib/analysis-view";

const panel = "rounded-2xl border border-brand-green/60 bg-brand-deep/40 p-4";
const SIDES: AnalysisSide[] = ["home", "away"];

/** Renk ölçeği en az bu kadar puanlık farka göre kurulur: küçük farklar abartılmaz. */
const MIN_SCALE = 10;

/**
 * Hücre rengi: üstün takımın rengi (yalnızca marka renkleri). Paylar çoğu maçta %40–60 arasında
 * kaldığı için koyuluk, o maçtaki en büyük farka göre ölçeklenir; sayı her hücrede yazılıdır.
 */
function cellStyle(home: number, scale: number) {
  const intensity = Math.min(1, Math.abs(home - 50) / scale);
  const mix = Math.round(15 + 60 * intensity);
  const color = home >= 50 ? "var(--color-brand-lime)" : "var(--color-brand-silver)";
  return {
    style: { backgroundColor: `color-mix(in srgb, ${color} ${mix}%, transparent)` },
    dark: mix > 45,
  };
}

export function MatchAnalysisView({ analysis, teams, sidePlayers, nameOf }: {
  analysis: MatchAnalysis | undefined;
  teams: Record<AnalysisSide, string>;
  sidePlayers: Record<AnalysisSide, ReadonlySet<string>>;
  nameOf: (id: string) => string;
}) {
  if (!analysis) {
    return <p className={`${panel} text-sm`}>Bu maç için analiz yok. Analiz, bu özellik eklendikten sonra oynanan maçlarda görünür.</p>;
  }
  const rows = heatmapRows(analysis);
  const scale = Math.max(MIN_SCALE, ...rows.flat().map(({ home }) => Math.abs(home - 50)));

  return (
    <div className="space-y-4">
      <section className={panel} aria-labelledby="analiz-bolge">
        <h2 id="analiz-bolge" className="font-display text-xl font-bold italic">Bölge hakimiyeti</h2>
        <p className="mt-1 text-sm">
          Her hücrede {teams.home} takımının o bölgedeki güç payı (maç ortalaması). {teams.home} soldan sağa hücum eder.
          Yeşil: {teams.home} üstün · gri: {teams.away} üstün.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[22rem] table-fixed border-separate border-spacing-1 text-center text-xs tabular-nums">
            <caption className="sr-only">Bölge hakimiyeti ısı haritası, {teams.home} payı yüzde olarak</caption>
            <thead>
              <tr>
                <th scope="col" className="w-16"><span className="sr-only">Koridor</span></th>
                {BAND_NAMES.map((name) => <th key={name} scope="col" className="font-normal">{name}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((cells, lane) => (
                <tr key={LANE_NAMES[lane]}>
                  <th scope="row" className="text-left font-normal">{LANE_NAMES[lane]}</th>
                  {cells.map(({ index, home }) => {
                    const { style, dark } = cellStyle(home, scale);
                    return (
                      <td key={index} style={style}
                        className={`rounded-md py-3 font-semibold ${dark ? "text-brand-charcoal" : "text-brand-silver"}`}>
                        %{home}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {SIDES.map((side) => (
            <div key={side}>
              <h3 className="font-semibold">{teams[side]}: en üstün 3 bölge</h3>
              <ol className="mt-1 list-decimal pl-5 text-sm">
                {strongestZones(analysis, side).map(({ index, name, share }) => (
                  <li key={index}>{name} <span className="tabular-nums">(%{share})</span></li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <section className={panel} aria-labelledby="analiz-koridor">
        <h2 id="analiz-koridor" className="font-display text-xl font-bold italic">Atak koridorları</h2>
        <p className="mt-1 text-sm">Açık oyun atakları, her takımın kendi hücum yönüne göre. Duran toplar sayılmaz.</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {SIDES.map((side) => (
            <table key={side} className="w-full text-left text-sm tabular-nums">
              <caption className="mb-1 text-left font-semibold">{teams[side]}</caption>
              <thead>
                <tr className="border-b border-brand-green/60">
                  <th scope="col" className="py-1 font-normal">Koridor</th>
                  <th scope="col" className="py-1 font-normal">Pay</th>
                  <th scope="col" className="py-1 font-normal">Atak</th>
                  <th scope="col" className="py-1 font-normal">Şutla biten</th>
                </tr>
              </thead>
              <tbody>
                {corridorRows(analysis, side).map((row) => (
                  <tr key={row.corridor} className="border-b border-brand-green/30">
                    <th scope="row" className="py-1 font-medium">{row.label}</th>
                    <td className="py-1">%{row.share}</td>
                    <td className="py-1">{row.attacks}</td>
                    <td className="py-1">{row.shots}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      </section>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className={panel} aria-labelledby="analiz-rol">
          <h2 id="analiz-rol" className="font-display text-xl font-bold italic">Rol uyumu</h2>
          <p className="mt-1 text-sm">Mevkisi dışında oynayan oyuncular ve kaybedilen güç.</p>
          {SIDES.map((side) => {
            const fits = roleFitRows(analysis, side, nameOf);
            return (
              <div key={side} className="mt-3">
                <h3 className="font-semibold">{teams[side]}</h3>
                {fits.length === 0 ? <p className="text-sm">Bütün oyuncular kendi mevkisinde oynadı.</p> : (
                  <ul className="mt-1 space-y-1 text-sm">
                    {fits.map((row) => (
                      <li key={row.playerId}>{row.text} <span className="tabular-nums">· güç kaybı %{row.lostPower}</span></li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>

        <section className={panel} aria-labelledby="analiz-tehdit">
          <h2 id="analiz-tehdit" className="font-display text-xl font-bold italic">En çok tehdit yaratanlar</h2>
          <p className="mt-1 text-sm">
            Beklenen tehdit (xT): topu daha tehlikeli bölgeye taşıyarak atağın gol olasılığına yapılan katkı.
          </p>
          {SIDES.map((side) => {
            const threats = topThreats(analysis, sidePlayers[side], nameOf);
            return (
              <div key={side} className="mt-3">
                <h3 className="font-semibold">{teams[side]}</h3>
                {threats.length === 0 ? <p className="text-sm">Tehdit yaratan açık oyun atağı yok.</p> : (
                  <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
                    {threats.map((row) => (
                      <li key={row.playerId}>{row.name} <span className="tabular-nums">· {formatThreat(row.value)}</span></li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
