const demoPages = new Set([
  "/kulup", "/kulup-kur", "/kadro", "/taktik", "/fikstur", "/puan-durumu",
  "/transfer", "/tesisler", "/mac/canli",
]);

export function isDemoTestMode(supabaseConfigured: boolean, setting: string | undefined) {
  return !supabaseConfigured && setting === "1";
}

export function allowsDemoTestPage(
  path: string,
  method: string,
  supabaseConfigured: boolean,
  setting: string | undefined,
) {
  return isDemoTestMode(supabaseConfigured, setting)
    && (method === "GET" || method === "HEAD")
    && demoPages.has(path);
}
