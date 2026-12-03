// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { CharacterPreview } from "./CharacterPreview";

const { observeScene } = vi.hoisted(() => ({ observeScene: vi.fn() }));
vi.mock("./PreviewScene", async (importOriginal) => ({
  ...await importOriginal(),
  PreviewScene: (props) => { observeScene(props); return null; },
}));

afterEach(() => {
  cleanup();
  observeScene.mockClear();
});

it("etiketli kontrolleri gösterir ve rol ile deseni sahne yapılandırmasına aktarır", () => {
  render(createElement(CharacterPreview));
  for (const label of ["Boy", "Genişlik", "Kilo", "Omuz", "Gövde", "Kol", "Bacak", "Kafa",
    "Birinci renk", "İkinci renk", "Desen", "Numara", "Rol", "Kaptan", "Kaleci",
    "Kamera türü", "Animasyon", "Detay seviyesi (LOD)", "Üçgen sayısı"]) {
    expect(screen.getByLabelText(label)).toBeDefined();
  }
  for (const name of ["Ön", "Arka", "Sol", "Sağ", "Üst", "Sola döndür", "Sağa döndür",
    "Yakınlaştır", "Uzaklaştır", "Kamerayı sıfırla", "Tel kafes", "İskelet", "Oynat",
    "Karakteri sıfırla", "GLB indir"]) {
    expect(screen.getByRole("button", { name, exact: true })).toBeDefined();
  }
  const role = screen.getByLabelText("Rol");
  expect(within(role).getAllByRole("option")).toHaveLength(8);
  fireEvent.change(role, { target: { value: "assistantReferee" } });
  fireEvent.change(screen.getByLabelText("Desen"), { target: { value: "solid" } });
  expect(observeScene.mock.lastCall[0].config).toMatchObject({
    role: "assistantReferee", kit: { pattern: "solid" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Oynat" }));
  fireEvent.click(screen.getByRole("button", { name: "Duraklat" }));
  expect(observeScene.mock.lastCall[0].playing).toBe(false);
});
