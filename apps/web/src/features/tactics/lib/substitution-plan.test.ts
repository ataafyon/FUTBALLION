import type { Player } from "@futballion/shared";
import { expect, it } from "vitest";
import { validSubstitutionPlan } from "./lineup";

it("yalnızca ilk 11 ve kendi yedekleriyle yazılmış geçerli kuralları kabul eder", () => {
  const starter = { id: "ilk", position: "FW" } as Player;
  const reserve = { id: "yedek", position: "FW" } as Player;
  const squad = new Map([[starter.id, starter], [reserve.id, reserve]]);
  const rule = { outgoingId: starter.id, incomingId: reserve.id, minute: 60, condition: "fitness", threshold: 55 };
  const valid = (plan: unknown) => validSubstitutionPlan(plan, ["ilk"], ["yedek"], squad);
  expect(valid([rule])).toBe(true);
  expect(valid([{ ...rule, incomingId: "rakip" }])).toBe(false);
  expect(valid([{ ...rule, minute: 60.5 }])).toBe(false);
  expect(valid([{ ...rule, threshold: 101 }])).toBe(false);
  expect(valid(Array.from({ length: 6 }, () => rule))).toBe(false);
});
