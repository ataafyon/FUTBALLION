// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

it("oyuncu adı tercihini yeni sayfa oturumunda yerel depodan okur", async () => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  });
  const { usePlayerLabelPreference } = await import("./usePlayerLabelPreference");
  const first = renderHook(usePlayerLabelPreference);
  expect(first.result.current.mode).toBe("holder");
  act(() => first.result.current.setMode("all"));
  first.unmount();

  vi.resetModules();
  const reloaded = await import("./usePlayerLabelPreference");
  const second = renderHook(reloaded.usePlayerLabelPreference);
  expect(second.result.current.mode).toBe("all");
  second.unmount();
  vi.unstubAllGlobals();
});
