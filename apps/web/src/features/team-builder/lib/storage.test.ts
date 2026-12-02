import { afterEach, expect, it, vi } from "vitest";
import { loadClub, loadDraft } from "./storage";

afterEach(() => vi.unstubAllGlobals());

function stubStorage(entries: Record<string, string>) {
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => entries[key] ?? null,
      setItem: (key: string, value: string) => { entries[key] = value; },
    },
  });
}

it("bozuk taslak oyuncu listesini yok sayar, hata fırlatmaz", () => {
  stubStorage({ "futballion.clubDraft.v2": JSON.stringify({ name: "Yıldız", players: {} }) });
  expect(loadDraft()).toEqual({ name: "Yıldız", players: [] });

  stubStorage({ "futballion.clubDraft.v2": JSON.stringify({ players: [null, 5, { firstName: "Ali", position: "GK" }] }) });
  expect(loadDraft()?.players).toEqual([{ firstName: "Ali", role: "GK" }]);
});

it("kayıtlı kulüpteki bozuk oyuncu kayıtlarını atlar", () => {
  stubStorage({ "futballion.club.v1": JSON.stringify({ id: "x", players: [null, { id: "p1", position: "FW", role: "ST" }] }) });
  expect(loadClub()?.players).toEqual([{ id: "p1", position: "FW", role: "ST" }]);
});
