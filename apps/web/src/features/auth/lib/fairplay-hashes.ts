import { createHmac } from "node:crypto";
import { isIP } from "node:net";

function networkPrefix(address: string | null): string | null {
  const ip = address?.trim() ?? "";
  if (isIP(ip) === 4) return ip.split(".").slice(0, 3).join(".") + "/24";
  if (isIP(ip) !== 6 || ip.includes("%")) return null;

  const normalized = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  const mapped = normalized.match(/^::ffff:([\da-f]+):([\da-f]+)$/);
  if (mapped) {
    const upper = parseInt(mapped[1], 16);
    const lower = parseInt(mapped[2], 16);
    return `${upper >> 8}.${upper & 255}.${lower >> 8}/24`;
  }
  const [left, right] = normalized.split("::");
  const head = left ? left.split(":") : [];
  const tail = right ? right.split(":") : [];
  const groups = right === undefined ? head : [...head, ...Array<string>(8 - head.length - tail.length).fill("0"), ...tail];
  return groups.slice(0, 3).join(":") + "/48";
}

export function sessionHashes(device: string, address: string | null, secret: string) {
  const hash = (purpose: string, value: string) =>
    createHmac("sha256", secret).update(purpose).update(":").update(value).digest("hex");

  const prefix = networkPrefix(address);
  return { p_device: hash("device", device.toLowerCase()), p_network: prefix ? hash("network", prefix) : null };
}
