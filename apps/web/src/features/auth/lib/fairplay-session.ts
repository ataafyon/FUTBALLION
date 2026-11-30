import "server-only";

import { cookies, headers } from "next/headers";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { deviceCookie, deviceIdPattern } from "./fairplay-device";
import { sessionHashes } from "./fairplay-hashes";

export async function recordFairplaySession(managerId: string) {
  const secret = process.env.FAIRPLAY_HMAC_SECRET?.trim();
  if (!secret) return null;

  const [jar, requestHeaders] = await Promise.all([cookies(), headers()]);
  const device = jar.get(deviceCookie)?.value;
  if (!device || !deviceIdPattern.test(device)) return null;

  const addressHeader = process.env.VERCEL === "1" ? "x-vercel-forwarded-for" : "x-futballion-client-ip";
  const trustProxy = process.env.VERCEL === "1" || process.env.FAIRPLAY_TRUST_PROXY === "1";
  const hashes = sessionHashes(device, trustProxy ? requestHeaders.get(addressHeader) : null, secret);
  const { error } = await getSupabaseAdminClient().rpc("record_fairplay_session", {
    p_manager: managerId,
    ...hashes,
  });
  if (error) throw error;
  return hashes.p_device;
}
