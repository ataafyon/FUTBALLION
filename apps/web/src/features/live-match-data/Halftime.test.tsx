import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HALF_TIME_BREAK_MS } from "@futballion/shared";
import { expect, it, vi } from "vitest";
import { Halftime } from "./Halftime";

vi.mock("./submit-intervention", () => ({ submitIntervention: vi.fn() }));

it("izleyiciye devre arası, skor ve sayaç gösterir", () => {
  const html = renderToStaticMarkup(createElement(Halftime, {
    id: "mac", homeId: "ev", homeName: "Yıldızspor", awayName: "Poyraz Gücü", events: [{ type: "goal", minute: 20, teamId: "ev" }],
    remainingMs: HALF_TIME_BREAK_MS - 999, manager: null,
  }));
  expect(html).toContain("Devre arası");
  expect(html).toContain(">3:00</output>");
  expect(html).toContain("1 – 0");
  expect(html).toContain(">Yıldızspor</p>");
  expect(html).toContain(">Poyraz Gücü</p>");
  expect(html).toContain('aria-label="İlk yarı skoru: Yıldızspor 1, Poyraz Gücü 0"');
  expect(html).not.toContain("Devre arası müdahalesi");
});

it("süre dolunca menajerin panelini kilitler", () => {
  const html = renderToStaticMarkup(createElement(Halftime, {
    id: "mac", homeId: "ev", homeName: "Yıldızspor", awayName: "Poyraz Gücü", events: [], remainingMs: 0,
    manager: { clubId: "ev", instructions: null, remainingChanges: 5, remainingWindows: 3, lineup: [], bench: [], saved: null },
  }));
  expect(html).toContain("İkinci yarı başlıyor…");
  expect(html).toContain("Devre arası müdahalesi");
  expect(html).toContain("<fieldset disabled");
});

it("talimat seçeneklerini taktik ekranındaki adlarla gösterir", () => {
  const html = renderToStaticMarkup(createElement(Halftime, {
    id: "mac", homeId: "ev", homeName: "Yıldızspor", awayName: "Poyraz Gücü", events: [], remainingMs: HALF_TIME_BREAK_MS,
    manager: { clubId: "ev", instructions: null, remainingChanges: 5, remainingWindows: 3, lineup: [], bench: [], saved: null },
  }));
  expect(html).toContain(">Karma</option>");
  expect(html).toContain(">Geride</option>");
  expect(html).toContain(">İleride</option>");
  expect(html).not.toContain("Karışık");
});
