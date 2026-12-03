import { describe, expect, it } from "vitest";
import { suspiciousAccounts, type AccountSession } from "./accounts";

const session = (accountId: string, worldId: string, overrides: Partial<AccountSession> = {}): AccountSession => ({
  accountId, worldId, clubId: `${worldId}-${accountId}`, deviceHash: `dev-${accountId}`, ipHash: `ip-${accountId}`,
  ...overrides,
});

describe("suspiciousAccounts dünya ayrımı", () => {
  it("hesapları giriş sırasından bağımsız olarak hep aynı sırada verir", () => {
    const sessions = [
      session("b", "w1", { deviceHash: "d" }),
      session("a", "w1", { deviceHash: "d" }),
    ];
    const flags = suspiciousAccounts(sessions);
    expect(flags.map(({ clubIds }) => clubIds)).toEqual([["w1-a", "w1-b"]]);
    expect(suspiciousAccounts([...sessions].reverse())).toEqual(flags);
  });

  it("bir dünyadaki cihaz uyarısı, başka dünyadaki ağ uyarısını gizlemez", () => {
    const flags = suspiciousAccounts([
      session("a", "w1", { deviceHash: "d", ipHash: "net1" }),
      session("b", "w1", { deviceHash: "d", ipHash: "net1" }),
      session("a", "w2", { deviceHash: "da", ipHash: "net2" }),
      session("b", "w2", { deviceHash: "db", ipHash: "net2" }),
    ]);
    expect(flags.map(({ kind, clubIds }) => [kind, clubIds])).toEqual([
      ["shared-device", ["w1-a", "w1-b"]],
      ["shared-network", ["w2-a", "w2-b"]],
    ]);
  });

  it("aynı dünyada cihaz uyarısı varsa aynı hesaplar için ağ uyarısı tekrar verilmez", () => {
    const flags = suspiciousAccounts([
      session("a", "w1", { deviceHash: "d", ipHash: "net" }),
      session("b", "w1", { deviceHash: "d", ipHash: "net" }),
    ]);
    expect(flags.map(({ kind }) => kind)).toEqual(["shared-device"]);
  });
});
