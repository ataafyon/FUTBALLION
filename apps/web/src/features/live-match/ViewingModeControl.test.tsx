// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useViewingMode, ViewingModeControl } from "./ViewingModeControl";

function PlayerSettings() {
  const [mode, changeMode] = useViewingMode();
  return <ViewingModeControl mode={mode} onChange={changeMode} />;
}

afterEach(() => vi.unstubAllGlobals());

it("oynatıcı yeniden açılınca seçimi yerel depodan yükler", () => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  });
  const first = render(<PlayerSettings />);
  const select = screen.getByRole<HTMLSelectElement>("combobox", { name: "İzleme modu" });
  expect(select.value).toBe("full");
  fireEvent.change(select, { target: { value: "goals" } });
  expect(localStorage.getItem("futballion-viewing-mode")).toBe("goals");
  first.unmount();
  const reloaded = render(<PlayerSettings />);
  expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "İzleme modu" }).value).toBe("goals");
  reloaded.unmount();

});
