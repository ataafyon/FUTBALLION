import { byScore, type FairplayFlag } from "./rules";

/** Bir oturum kaydı. Cihaz ve IP sunucuda özetlenir (hash); ham IP burada tutulmaz. */
export interface AccountSession {
  accountId: string;
  worldId: string;
  /** Hesabın o dünyada yönettiği kulüp. Henüz kulübü yoksa null. */
  clubId: string | null;
  deviceHash: string;
  ipHash: string;
}

type Owner = { accountId: string; clubId: string };

function sharedOwners(sessions: readonly AccountSession[], key: "deviceHash" | "ipHash"): Map<string, Owner[]> {
  const groups = new Map<string, Map<string, Owner>>();
  for (const session of sessions) {
    if (!session.clubId) continue;
    const group = `${session.worldId}|${session[key]}`;
    const owners = groups.get(group) ?? new Map<string, Owner>();
    owners.set(session.accountId, { accountId: session.accountId, clubId: session.clubId });
    groups.set(group, owners);
  }
  const shared = new Map<string, Owner[]>();
  for (const [group, owners] of groups) {
    if (owners.size > 1) shared.set(group, [...owners.values()].sort((a, b) => a.accountId.localeCompare(b.accountId)));
  }
  return shared;
}

/** Aynı dünyada aynı cihazdan veya ağdan birden fazla kulüp yöneten hesapları işaretler. */
export function suspiciousAccounts(sessions: readonly AccountSession[]): FairplayFlag[] {
  const flags: FairplayFlag[] = [];
  const devicePairs = new Set<string>();

  for (const owners of sharedOwners(sessions, "deviceHash").values()) {
    const accountIds = owners.map(({ accountId }) => accountId);
    devicePairs.add(accountIds.join("|"));
    flags.push({
      kind: "shared-device",
      score: 80,
      message: `${owners.length} hesap aynı cihazdan aynı dünyada farklı kulüpler yönetiyor (çoklu hesap olabilir).`,
      clubIds: owners.map(({ clubId }) => clubId),
      accountIds,
    });
  }

  for (const owners of sharedOwners(sessions, "ipHash").values()) {
    const accountIds = owners.map(({ accountId }) => accountId);
    if (devicePairs.has(accountIds.join("|"))) continue;
    flags.push({
      kind: "shared-network",
      // Düşük puan: aynı evde yaşayan kardeşler veya aynı okul ağı da olabilir.
      score: 30,
      message: `${owners.length} hesap aynı internet bağlantısından aynı dünyada oynuyor. `
        + "Aynı evdeki kişiler olabilir; tek başına hile kanıtı değildir.",
      clubIds: owners.map(({ clubId }) => clubId),
      accountIds,
    });
  }

  return byScore(flags);
}
