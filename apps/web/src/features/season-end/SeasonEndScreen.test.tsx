import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("../season/useSeason", () => ({ useSeason: () => ({ season: null, loading: false }) }));

it("kulübü olmayan oyuncuya kulüp kurma bağlantısı gösterir", async () => {
  const { SeasonEndScreen } = await import("./SeasonEndScreen");
  const html = renderToStaticMarkup(createElement(SeasonEndScreen));
  expect(html).toContain("Sezonu görmek için önce kulübünü kur.");
  expect(html).toMatch(/<a[^>]*href="\/kulup-kur"[^>]*>Kulübünü kur<\/a>/);
});
