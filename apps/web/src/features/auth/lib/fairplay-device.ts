export const deviceCookie = "futballion_device";
export const deviceIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function ensureFairplayDevice() {
  const existing = document.cookie.split("; ").find((part) => part.startsWith(deviceCookie + "="));
  if (existing && deviceIdPattern.test(existing.slice(deviceCookie.length + 1))) return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${deviceCookie}=${crypto.randomUUID()}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}
