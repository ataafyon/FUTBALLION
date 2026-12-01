// GEL-12 (#315): servis çalışanının önbellek kuralı — API ve Supabase istekleri ASLA önbelleğe girmez.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

type Rule = (request: { method: string; url: string; mode?: string }, origin: string) => "page" | "static" | null;

function loadRule(): Rule {
  const source = readFileSync(fileURLToPath(new URL("../../../../public/sw.js", import.meta.url)), "utf8");
  const fakeSelf: { cacheRule?: Rule; addEventListener: () => void } = { addEventListener: () => {} };
  new Function("self", source)(fakeSelf);
  return fakeSelf.cacheRule!;
}

const origin = "https://futballion.example";
const rule = loadRule();

describe("servis çalışanı önbellek kuralı", () => {
  it.each([
    ["Supabase isteği", { method: "GET", url: "https://proje.supabase.co/rest/v1/clubs" }],
    ["Supabase sayfa açılışı bile", { method: "GET", url: "https://proje.supabase.co/auth/v1/callback", mode: "navigate" }],
    ["API isteği", { method: "GET", url: `${origin}/api/match/1/second-half` }],
    ["API sayfa açılışı", { method: "GET", url: `${origin}/api/cron/matchday`, mode: "navigate" }],
    ["taktik kaydı (POST)", { method: "POST", url: `${origin}/taktik`, mode: "navigate" }],
    ["sunucu bileşeni verisi", { method: "GET", url: `${origin}/kadro?_rsc=abc` }],
    ["resim", { method: "GET", url: `${origin}/brand/stadyum.webp` }],
  ])("%s → önbellek yok", (_name, request) => {
    expect(rule(request, origin)).toBeNull();
  });

  it("sayfa açılışı önce ağ; statik kabuk önce önbellek", () => {
    expect(rule({ method: "GET", url: `${origin}/fikstur`, mode: "navigate" }, origin)).toBe("page");
    expect(rule({ method: "GET", url: `${origin}/_next/static/chunks/a1b2.js` }, origin)).toBe("static");
  });
});
