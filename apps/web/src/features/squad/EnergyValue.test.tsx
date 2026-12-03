import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { EnergyValue } from "./EnergyValue";

it("geçerli enerjiyi çubuk ve sayı olarak gösterir", () => {
  const markup = renderToStaticMarkup(createElement(EnergyValue, { condition: 62.4 }));
  expect(markup).toContain('aria-label="Enerji %62"');
  expect(markup).toContain('style="width:62%"');
  expect(markup).toContain(">%62</span>");
  expect(markup).not.toMatch(/tahmin|öneri|uyarı/i);
});
