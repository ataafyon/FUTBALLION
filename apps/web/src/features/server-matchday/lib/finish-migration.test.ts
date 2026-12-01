import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const directory = new URL("../../../../../../supabase/migrations/", import.meta.url);

/** Veritabanında geçerli olan, fonksiyonu en son tanımlayan migration'daki gövde. */
function latestDefinition(name: string): { file: string; body: string } {
  const header = new RegExp(`create (?:or replace )?function public\\.${name}\\(`, "g");
  const [file, sql] = readdirSync(directory).filter((entry) => entry.endsWith(".sql")).sort()
    .map((entry) => [entry, readFileSync(new URL(entry, directory), "utf8")] as const)
    .filter(([, text]) => new RegExp(header.source).test(text))
    .at(-1)!;
  const start = [...sql.matchAll(header)].at(-1)!.index;
  return { file, body: sql.slice(start, sql.indexOf("$$;", start)) };
}

describe("maç sonu kaydı (finish_segmented_matchday)", () => {
  const { file, body } = latestDefinition("finish_segmented_matchday");

  it("maç sırasında biten antrenmanın kondisyon ve sakatlık etkisini korur (GEL-16)", () => {
    expect(body, file).toContain("p.condition + s.condition_change");
    expect(body, file).toContain("then p.injury");
    expect(body, file).toMatch(/from public\.training_schedules[\s\S]*for update/);
  });

  it("devre arası düzenindeki ikinci yarıyı ve eski parçalı maçları bekler (GEL-14)", () => {
    expect(body, file).toContain("public.fixture_segments");
    expect(body, file).toMatch(/s\.segment = 2/);
    expect(body, file).toContain("public.legacy_fixture_segments");
  });
});
