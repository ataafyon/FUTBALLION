import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const root = __dirname;
// İstemci bileşeni (metadata veremez), ana sayfa (varsayılan başlık) ve başka bir kartta değişen sayfa.
const skipped = new Set(["page.tsx", "(game)/mac/page.tsx", "(game)/transfer/page.tsx"]);

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name === "page.tsx" || name === "not-found.tsx" ? [relative(root, path).replaceAll("\\", "/")] : [];
  });
}

function titleOf(file: string): string | undefined {
  return readFileSync(join(root, file), "utf8").match(/title:\s*"([^"]+)"/)?.[1];
}

describe("sekme başlıkları", () => {
  it("kök düzen sayfa başlığını FUTBALLION ekiyle tamamlar", () => {
    expect(readFileSync(join(root, "layout.tsx"), "utf8")).toContain('template: "%s | FUTBALLION"');
  });

  it("her sayfa kendi kısa başlığını verir, FUTBALLION ekini tekrar etmez", () => {
    const files = pages(root).filter((file) => !skipped.has(file));
    expect(files.length).toBeGreaterThan(25);
    for (const file of files) {
      const title = titleOf(file);
      expect(title, file).toBeTruthy();
      expect(title, file).not.toMatch(/FUTBALLION/);
    }
  });
});
