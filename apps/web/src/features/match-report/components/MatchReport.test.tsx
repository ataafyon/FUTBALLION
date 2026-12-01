import { simulateMatchWithTactics, type MatchSide } from "@futballion/engine";
import { FORMATION_SLOTS, STARTING_ATTRIBUTES, roleLine, type Crest, type Role } from "@futballion/shared";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MatchReport } from "./MatchReport";

const crest: Crest = { type: "uploaded", url: "/logo.png" };
const slots = FORMATION_SLOTS["4-4-2"];

function side(id: string, roles: Partial<Record<number, Role>> = {}): MatchSide {
  return {
    formation: "4-4-2",
    team: {
      id, name: id,
      lineup: slots.map((slot, index) => {
        const role = roles[index] ?? slot.role;
        return { id: `${id}-${index}`, name: `${id} ${index}`, role, position: roleLine(role), rating: 55, attributes: STARTING_ATTRIBUTES };
      }),
    },
  };
}

// Son yer forvet; oraya doğal stoper konur → rol uyumu listesinde görünmeli.
const striker = slots.length - 1;
const home = side("ev", { [striker]: "CB" });
const away = side("dep");
const result = simulateMatchWithTactics(home, away, 11);
const playerNames = Object.fromEntries([...home.team.lineup, ...away.team.lineup].map((p) => [p.id, `Oyuncu ${p.id}`]));
const report = (props: { minute?: number; analysis?: boolean } = {}) => renderToStaticMarkup(createElement(MatchReport, {
  result: { ...result, playerNames, ...(props.analysis === false && { analysis: undefined }) },
  homeClub: { name: "Yıldızspor", crest },
  awayClub: { name: "Poyraz Gücü", crest },
  minute: props.minute,
}));

describe("maç raporu Analiz sekmesi (GEL-05)", () => {
  it("maç sonu raporunda Olaylar ve Analiz sekmeleri; ısı haritası, koridorlar ve rol uyumu görünür", () => {
    const html = report();
    expect(html).toContain('role="tablist"');
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*>Olaylar</);
    expect(html).toContain(">Analiz</button>");

    expect(html).toContain("Bölge hakimiyeti");
    const cells = html.match(/<td[^>]*rounded-md py-3[^>]*>%\d+<\/td>/g) ?? [];
    expect(cells).toHaveLength(30);

    expect(html).toContain("Atak koridorları");
    for (const team of ["Yıldızspor", "Poyraz Gücü"]) {
      const table = html.split(`<caption class="mb-1 text-left font-semibold">${team}</caption>`)[1]!.split("</table>")[0]!;
      const shares = [...table.matchAll(/<td class="py-1">%(\d+)<\/td>/g)].map((match) => Number(match[1]));
      expect(shares).toHaveLength(3);
      const sum = shares.reduce((total, value) => total + value, 0);
      expect(sum === 100 || sum === 0).toBe(true);
    }

    expect(html).toContain("Rol uyumu");
    expect(html).toContain(`Oyuncu ev-${striker} (CB) ${slots[striker]!.role}&#x27;de %`);
    expect(html).toContain("En çok tehdit yaratanlar");
    expect(html).not.toMatch(/öneri|yapmalısın|yapın/i);
  });

  it("maç sürerken (dakika verilmiş) analiz gösterilmez", () => {
    const html = report({ minute: 30 });
    expect(html).not.toContain("Analiz");
    expect(html).not.toContain("Bölge hakimiyeti");
    expect(html).toContain("Maç olayları");
  });

  it("analiz alanı olmayan eski maçta bunu söyler", () => {
    expect(report({ analysis: false })).toContain("Bu maç için analiz yok.");
  });
});
