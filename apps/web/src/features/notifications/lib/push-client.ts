// GEL-06 (#309): tarayıcıda bildirim aboneliği. İzin YALNIZCA kullanıcı bir düğmeye basınca istenir.
import { getSupabaseBrowserClient } from "../../../lib/supabase/client";

export const PUSH_OFFER_KEY = "futballion.push-offer";
export const SERVICE_WORKER_URL = "/sw.js";

/** VAPID açık anahtarını (base64url) tarayıcının istediği bayt dizisine çevirir. */
export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** iPhone/iPad'de web push yalnızca ana ekrana eklenmiş uygulamada çalışır. */
export function needsHomeScreen(userAgent: string, standalone: boolean): boolean {
  return /iPhone|iPad|iPod/i.test(userAgent) && !standalone;
}

export type PushState = "unsupported" | "needs-home-screen" | "denied" | "off" | "on";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function standalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
    && Boolean(publicKey);
}

export async function currentPushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  if (needsHomeScreen(navigator.userAgent, standalone())) return "needs-home-screen";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
  const subscription = await registration?.pushManager.getSubscription();
  return subscription && Notification.permission === "granted" ? "on" : "off";
}

/** İzin ister, cihazı abone eder ve aboneliği hesaba kaydeder. */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported() || !publicKey) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL);
  await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(publicKey) });
  const json = subscription.toJSON();
  const client = getSupabaseBrowserClient();
  if (!client || !json.endpoint || !json.keys?.p256dh || !json.keys.auth) return "off";
  // Aynı cihaz ikinci kez kaydedilmez (endpoint tekil); hata "zaten var" ise sorun değil.
  const { error } = await client.from("push_subscriptions")
    .insert({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth });
  if (error && error.code !== "23505") {
    await subscription.unsubscribe();
    return "off";
  }
  return "on";
}

/** Bu cihazdaki aboneliği kaldırır. */
export async function disablePush(): Promise<PushState> {
  const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    await getSupabaseBrowserClient()?.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
    await subscription.unsubscribe();
  }
  return "off";
}
