import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { draftToPlayers } from "../team-builder/lib/to-players";
import { autoLineup, createTactic } from "./lib/lineup";

vi.mock("./lib/actions", () => ({ saveRemoteTactic: vi.fn() }));
vi.mock("../notifications/ToastProvider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const clubId = "test-club";
const players = draftToPlayers(Array.from({ length: 13 }, (_, index) => ({
  key: String(index), firstName: "Oyuncu", lastName: String(index + 1),
  position: index === 0 ? "GK" : "DF", age: 23, shirtNumber: index + 1,
  appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
})), clubId);

it("değişiklik planındaki her Sil düğmesi hangi kuralı sildiğini söyler", async () => {
  const { TacticsScreen } = await import("./TacticsScreen");
  const lineup = autoLineup(createTactic(clubId), players);
  const tactic = {
    ...lineup,
    substitutes: [players[12]!.id],
    substitutionPlan: [{ minute: 60, outgoingId: lineup.startingEleven[1]!, incomingId: players[12]!.id, condition: "minute" as const }],
  };
  const html = renderToStaticMarkup(createElement(TacticsScreen, { remote: { players, tactic } }));
  const outgoing = players.find(({ id }) => id === lineup.startingEleven[1])!;
  expect(html).toContain(`aria-label="60′ Oyuncu ${outgoing.lastName} → Oyuncu 13 kuralını sil"`);
});
