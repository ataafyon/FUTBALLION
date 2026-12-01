// GEL-13 (#316): hafif, kişisel veri içermeyen istemci hata raporu.
// Rapora giren: hata türü, mesajın ilk 300 karakteri, yığın izinin ilk 10 satırı, sorgu dizesiz sayfa yolu,
// tarayıcı ve işletim sistemi AİLESİ, WebGL sürücü özeti, kalite ayarı, FPS özeti.
// Rapora GİRMEYEN: e-posta, kullanıcı kimliği (UUID), IP, tam URL, sorgu dizesi, oturum anahtarları.
// Gönderim Supabase'deki report_client_error() fonksiyonuyla; hız sınırı sunucuda.

export type ClientErrorKind = "error" | "unhandledrejection" | "react" | "webglcontextlost" | "performance";

export interface ClientErrorReport {
  kind: ClientErrorKind;
  message: string;
  stack: string;
  path: string;
  browser: string;
  os: string;
  renderer: string;
  quality: string;
  fps: number | null;
  qualityDrops: number | null;
}

export const MESSAGE_LIMIT = 300;
export const STACK_LINES = 10;

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const JWT = /\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g;
const URL_QUERY = /(https?:\/\/[^\s?#"')]+)[?#][^\s"')]*/gi;
const LONG_TOKEN = /\b[A-Za-z0-9_-]{32,}\b/g;

/** Metinden kişisel ve gizli bilgileri temizler. */
export function scrub(text: string): string {
  return text
    .replace(JWT, "[anahtar]")
    .replace(EMAIL, "[e-posta]")
    .replace(UUID, "[kimlik]")
    .replace(URL_QUERY, "$1")
    .replace(LONG_TOKEN, "[anahtar]");
}

/** Sayfa yolu: yalnızca yol; sorgu dizesi ve parça yok, kimlik benzeri parçalar maskelenir. */
export function cleanPath(path: string): string {
  let pathname = path;
  try {
    pathname = new URL(path, "http://x").pathname;
  } catch {
    pathname = path.split(/[?#]/)[0] ?? "";
  }
  return scrub(pathname).replace(/\/\d{4,}(?=\/|$)/g, "/[sayı]").slice(0, 200);
}

/** Tarayıcı ve işletim sistemi AİLESİ (sürüm yok). */
export function deviceFamily(userAgent: string): { browser: string; os: string } {
  const ua = userAgent;
  const browser = /SamsungBrowser/i.test(ua) ? "Samsung Internet"
    : /Edg\//i.test(ua) ? "Edge"
      : /OPR\/|Opera/i.test(ua) ? "Opera"
        : /Firefox|FxiOS/i.test(ua) ? "Firefox"
          : /CriOS|Chrome|Chromium/i.test(ua) ? "Chrome"
            : /Safari/i.test(ua) ? "Safari"
              : "Diğer";
  const os = /Android/i.test(ua) ? "Android"
    : /iPhone|iPad|iPod/i.test(ua) ? "iOS"
      : /Windows/i.test(ua) ? "Windows"
        : /Mac OS X|Macintosh/i.test(ua) ? "macOS"
          : /CrOS/i.test(ua) ? "ChromeOS"
            : /Linux/i.test(ua) ? "Linux"
              : "Diğer";
  return { browser, os };
}

export function buildErrorReport(input: {
  kind: ClientErrorKind;
  error?: unknown;
  path: string;
  userAgent: string;
  renderer?: string;
  quality?: string;
  fps?: number;
  qualityDrops?: number;
}): ClientErrorReport {
  const error = input.error;
  const rawMessage = error instanceof Error ? `${error.name}: ${error.message}`
    : typeof error === "string" ? error
      : error === undefined ? "" : (() => {
        try { return JSON.stringify(error); } catch { return String(error); }
      })();
  const rawStack = error instanceof Error && typeof error.stack === "string" ? error.stack : "";
  const { browser, os } = deviceFamily(input.userAgent);
  const finite = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? n : null);
  return {
    kind: input.kind,
    message: scrub(rawMessage).slice(0, MESSAGE_LIMIT),
    stack: rawStack.split("\n").slice(0, STACK_LINES).map((line) => scrub(line).slice(0, 200)).join("\n"),
    path: cleanPath(input.path),
    browser,
    os,
    renderer: scrub(input.renderer ?? "").slice(0, 120),
    quality: (input.quality ?? "").slice(0, 16),
    fps: finite(input.fps) === null ? null : Math.round(input.fps! * 10) / 10,
    qualityDrops: finite(input.qualityDrops),
  };
}

/** İstemci tarafı ek sınır (sunucudaki dakikada 5 sınırına ek, gereksiz istekleri önler). */
export function createReportLimiter(limit = 5, windowMs = 60_000) {
  const sent: number[] = [];
  return (now: number) => {
    while (sent.length && now - sent[0]! >= windowMs) sent.shift();
    if (sent.length >= limit) return false;
    sent.push(now);
    return true;
  };
}

// --- Tarayıcı ---

let rendererCache: string | undefined;

/** WebGL sürücü özeti (UNMASKED_RENDERER). Destek yoksa boş. */
export function webglRenderer(): string {
  if (rendererCache !== undefined) return rendererCache;
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    rendererCache = info && gl ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  } catch {
    rendererCache = "";
  }
  return rendererCache;
}

const allow = createReportLimiter();

/** Raporu gönderir; ayar/oturum yoksa ya da sınır dolduysa sessizce vazgeçer. Hata fırlatmaz. */
export async function sendErrorReport(report: ClientErrorReport): Promise<void> {
  if (!allow(Date.now())) return;
  try {
    const { getSupabaseBrowserClient } = await import("./supabase/client");
    const client = getSupabaseBrowserClient();
    if (!client) return;
    await client.rpc("report_client_error", { report: { ...report } });
  } catch {
    // Raporlama asla kullanıcıya hata göstermez.
  }
}

/** Hatayı tarayıcı bağlamından raporlar (yol, tarayıcı, sürücü otomatik). */
export function reportClientError(kind: ClientErrorKind, error: unknown, extra: { quality?: string; fps?: number; qualityDrops?: number } = {}) {
  if (typeof window === "undefined") return;
  void sendErrorReport(buildErrorReport({
    kind, error, path: window.location.pathname, userAgent: navigator.userAgent, renderer: webglRenderer(), ...extra,
  }));
}
