import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AcademyScreen } from "./AcademyScreen";
import type { AcademyState } from "./lib/load-academy";

vi.mock("./lib/actions", () => ({ startYouthTraining: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("server-only", () => ({}));

const base: AcademyState = {
  clubId: "kulup", level: 1, squadSize: 25, serverNow: "2026-12-02T09:00:00.000Z", active: null, recent: [],
};

it("kulübü olmayana dünyaya katılmasını söyler", () => {
  const html = renderToStaticMarkup(createElement(AcademyScreen, { academy: null }));
  expect(html).toContain("Akademi için bir dünyaya katıl.");
  expect(html).toContain('href="/dunya"');
});

it("seviyeye göre süreyi ve gücü gösterir, rol seçtirir", () => {
  const html = renderToStaticMarkup(createElement(AcademyScreen, { academy: { ...base, level: 10 } }));
  expect(html).toMatch(/<dt>Yetişme süresi<\/dt><dd[^>]*>3 gün<\/dd>/);
  expect(html).toMatch(/<dt>Yaş<\/dt><dd[^>]*>16<\/dd>/);
  expect(html).toMatch(/<dt>Tüm özellikler<\/dt><dd[^>]*>50<\/dd>/);
  expect(html).toContain(">Stoper</option>");
  expect(html).toContain(">Kaleci</option>");
});

it("devam eden yetiştirmede yeni başlatma formu göstermez", () => {
  const html = renderToStaticMarkup(createElement(AcademyScreen, { academy: { ...base, active: {
    id: "y", role: "ST", level: 1, attributeValue: 40, startsAt: "2026-12-01T09:00:00.000Z",
    completesAt: "2026-12-11T09:00:00.000Z", status: "training", playerName: null,
  } } }));
  expect(html).toContain("Yetişen oyuncu");
  expect(html).toContain("Rol: Santrfor");
  expect(html).toContain("Tüm özellikler 40");
  expect(html).not.toContain("Oyuncu yetiştir");
});

it("kadro doluyken yetiştir butonu kapalı", () => {
  const html = renderToStaticMarkup(createElement(AcademyScreen, { academy: { ...base, squadSize: 30 } }));
  expect(html).toContain("Kadro 30 oyuncuyla dolu.");
  expect(html).toMatch(/<button type="submit" disabled=""/);
});
