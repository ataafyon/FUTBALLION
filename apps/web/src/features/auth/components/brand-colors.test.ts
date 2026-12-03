import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

it("üyelik ekranları yalnızca marka renklerini kullanır (elle yazılmış renk sınıfı yok)", () => {
  const files = readdirSync(__dirname).filter((name) => name.endsWith(".tsx"));
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    expect(readFileSync(join(__dirname, file), "utf8"), file).not.toMatch(/(?:bg|text|border|from|to|via)-\[#[0-9a-f]{3,8}\]/i);
  }
});
