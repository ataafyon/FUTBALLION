import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/crest/components/ClubCrest", () => ({ ClubCrest: () => null }));
vi.mock("@/features/crest/components/CrestEditor", () => ({ CrestEditor: () => null }));

import { ClubStep } from "./ClubStep";

describe("ClubStep", () => {
  it("ad ve kısaltma hatalarını marka rengiyle ve ekran okuyucuya duyurarak gösterir", () => {
    const html = renderToStaticMarkup(createElement(ClubStep, {
      draft: {
        name: "A", shortName: "X", crest: { type: "uploaded", url: "/logo.png" },
        primaryColor: "#1f7a4e", secondaryColor: "#0b3d2e", players: [],
      },
      issues: [
        { field: "name", message: "Kulüp adı çok kısa." },
        { field: "shortName", message: "Kısaltma 3 harf olmalı." },
      ],
      onChange: () => {},
    }));
    expect(html).toContain('role="alert" class="mt-1 block text-sm text-brand-silver">Kulüp adı çok kısa.');
    expect(html).toContain('role="alert" class="mt-1 block text-sm text-brand-silver">Kısaltma 3 harf olmalı.');
    expect(html).not.toContain("red-");
  });
});
