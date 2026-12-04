"use client";

// GEL-12 (#315): servis çalışanını kaydeder (yalnızca üretimde; geliştirmede eski dosya önbelleği olmasın).
// Çıkış yapılınca çevrimdışı için saklanan fikstür/kadro sayfaları silinir.
import { useEffect } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
    const auth = getSupabaseBrowserClient()?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") navigator.serviceWorker.controller?.postMessage({ type: "clear-pages" });
    });
    return () => auth?.data.subscription.unsubscribe();
  }, []);
  return null;
}
