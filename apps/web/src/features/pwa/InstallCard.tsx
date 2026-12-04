"use client";

// GEL-12 (#315): "Ana ekrana ekle" kartı. Tarayıcı kurulabilir olduğunu bildirince düğme,
// iPhone'da "Paylaş → Ana Ekrana Ekle" anlatımı. Kapatılınca bir daha çıkmaz.
import { useEffect, useState } from "react";
import { INSTALL_DISMISS_KEY, installCardMode, type InstallCardMode } from "./lib/install";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function dismissed() {
  try { return window.localStorage.getItem(INSTALL_DISMISS_KEY) !== null; } catch { return false; }
}

const button = "min-h-11 rounded-lg px-4 font-bold";

export function InstallCard() {
  const [mode, setMode] = useState<InstallCardMode>(null);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const decide = (canPrompt: boolean) => setMode(installCardMode({
      canPrompt, userAgent: navigator.userAgent, standalone: standalone(), dismissed: dismissed(),
    }));
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
      decide(true);
    };
    const onInstalled = () => setMode(null);
    const frame = requestAnimationFrame(() => decide(false));
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!mode) return null;

  const close = () => {
    try { window.localStorage.setItem(INSTALL_DISMISS_KEY, "1"); } catch { /* depolama kapalı */ }
    setMode(null);
  };

  return (
    <aside aria-labelledby="install-card-title" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-lime bg-brand-deep p-3 text-brand-silver">
      <div className="min-w-0 flex-1">
        <p id="install-card-title" className="font-display text-lg font-extrabold">FUTBALLION’u ana ekrana ekle</p>
        {mode === "prompt" ? (
          <p className="text-sm">Uygulama gibi tam ekran açılır, maç bildirimleri gelir.</p>
        ) : (
          <p className="text-sm">
            Safari’de alttaki <b>Paylaş</b> düğmesine dokun, <b>Ana Ekrana Ekle</b>’yi seç. Ana ekrandan açınca tam ekran
            olur ve maç bildirimleri gelebilir.
          </p>
        )}
      </div>
      <div className="flex gap-2">
        {mode === "prompt" && prompt && (
          <button type="button" className={`${button} bg-brand-lime text-brand-charcoal`} onClick={async () => {
            await prompt.prompt();
            await prompt.userChoice.catch(() => null);
            setPrompt(null);
            close();
          }}>
            Ana ekrana ekle
          </button>
        )}
        <button type="button" className={`${button} border border-brand-green`} onClick={close}>
          {mode === "prompt" ? "Şimdi değil" : "Tamam"}
        </button>
      </div>
    </aside>
  );
}
