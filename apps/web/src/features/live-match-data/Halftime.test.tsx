import { createElement, type FormEvent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_TEAM_INSTRUCTIONS, HALF_TIME_BREAK_MS } from "@futballion/shared";
import { expect, it, vi } from "vitest";
import { Halftime } from "./Halftime";
import { submitIntervention } from "./submit-intervention";

type SubmitHandler = (event: FormEvent<HTMLFormElement>) => Promise<void>;
const { onSubmit } = vi.hoisted(() => ({
  onSubmit: { current: undefined as SubmitHandler | undefined },
}));
vi.mock("react/jsx-dev-runtime", async (importOriginal) => {
  const runtime = await importOriginal<typeof import("react/jsx-dev-runtime")>();
  return {
    ...runtime,
    jsxDEV: (...args: Parameters<typeof runtime.jsxDEV>) => {
      if (args[0] === "form") onSubmit.current = (args[1] as { onSubmit?: SubmitHandler }).onSubmit;
      return runtime.jsxDEV(...args);
    },
  };
});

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
    currentFormation: "5-4-1",
    manager: { clubId: "ev", instructions: null, remainingChanges: 5, remainingWindows: 3, lineup: [], bench: [], saved: null },
  }));
  expect(html).toContain(">Karma</option>");
  expect(html).toContain(">Geride</option>");
  expect(html).toContain(">İleride</option>");
  expect(html).toContain('<option selected="">5-4-1</option>');
  expect(html).not.toContain("Karışık");
});

it("kayıtlı dizilişi seçili gösterir ve müdahaleyle birlikte gönderir", async () => {
  const html = renderToStaticMarkup(createElement(Halftime, {
    id: "mac", homeId: "ev", homeName: "Yıldızspor", awayName: "Poyraz Gücü", events: [],
    remainingMs: HALF_TIME_BREAK_MS, currentFormation: "4-4-2",
    manager: {
      clubId: "ev", instructions: null, remainingChanges: 5, remainingWindows: 3, lineup: [], bench: [],
      saved: { formation: "3-5-2", instructions: DEFAULT_TEAM_INSTRUCTIONS, substitutions: [] },
    },
  }));
  expect(html).toContain("Diziliş");
  expect(html).toContain('<option selected="">3-5-2</option>');
  expect(onSubmit.current).toBeDefined();
  await onSubmit.current!({ preventDefault: vi.fn() } as unknown as FormEvent<HTMLFormElement>);
  expect(submitIntervention).toHaveBeenCalledWith("mac", "ev", expect.any(String), {
    formation: "3-5-2", instructions: DEFAULT_TEAM_INSTRUCTIONS, substitutions: [],
  });
});
