"use client";

import { useEffect, useState } from "react";
import { getFullscreenMode, type FullscreenMode } from "./lib/mode";
import { isPhone, lockLandscape, unlockOrientation } from "./lib/orientation";

type WebkitDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

function readMode(): FullscreenMode {
  const doc = document as WebkitDocument;
  return getFullscreenMode({
    fullscreenEnabled: Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled),
    standalone:
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
  });
}

function isFullscreenNow(): boolean {
  const doc = document as WebkitDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

function ExpandIcon({ exit }: { exit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {exit ? (
        <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
      ) : (
        <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
      )}
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-5 w-5 align-text-bottom" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 15V3M8 7l4-4 4 4M5 11v9h14v-9" />
    </svg>
  );
}

/**
 * Tam ekran tuşu. Android/bilgisayarda gerçek tam ekran; iPhone'da Apple izin vermediği için
 * "Ana Ekrana Ekle" rehberi (ana ekrandan açılınca adres çubuğu olmadan uygulama gibi açılır).
 */
export function FullscreenButton({ className = "" }: { className?: string }) {
  const [mode, setMode] = useState<FullscreenMode>("unsupported");
  const [full, setFull] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı özellikleri ancak istemcide okunabilir
    setMode(readMode());
    const onChange = () => setFull(isFullscreenNow());
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, []);

  if (mode === "hidden" || mode === "unsupported") return null;

  async function toggle() {
    if (mode === "ios-guide") {
      setGuideOpen(true);
      return;
    }
    const doc = document as WebkitDocument;
    try {
      if (isFullscreenNow()) {
        unlockOrientation(screen.orientation);
        await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
      } else {
        const el = document.documentElement as WebkitElement;
        await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : el.webkitRequestFullscreen?.());
        // GEL-12: telefonda maçı yatay izle (destek yoksa sessizce geçer).
        if (isPhone(navigator.maxTouchPoints ?? 0, Math.min(screen.width, screen.height))) await lockLandscape(screen.orientation);
      }
    } catch {
      // Tarayıcı reddederse sessizce geç.
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-label={full ? "Tam ekrandan çık" : "Tam ekran"}
        title={full ? "Tam ekrandan çık" : "Tam ekran"}
        className={`rounded-md border border-brand-green bg-brand-charcoal/70 p-1.5 text-brand-silver backdrop-blur hover:border-brand-lime hover:text-brand-lime focus-visible:outline-2 focus-visible:outline-brand-lime ${className}`}
      >
        <ExpandIcon exit={full} />
      </button>

      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fullscreen-guide-title"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-brand-charcoal/80 p-4 sm:items-center"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-brand-green bg-brand-deep p-5 text-brand-silver shadow-[0_0_40px_-10px_var(--color-brand-lime)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="fullscreen-guide-title" className="font-display text-xl font-extrabold italic text-brand-silver">
              Tam ekran için
            </h2>
            <p className="mt-2 text-sm text-brand-silver/80">
              iPhone, sitelerin kendini tam ekran yapmasına izin vermiyor. Oyunu ana ekrana eklersen adres çubuğu olmadan,
              uygulama gibi açılır:
            </p>
            <ol className="mt-4 space-y-2 text-sm">
              <li>
                <b className="text-brand-lime">1.</b> Tarayıcıdaki <b>Paylaş</b> <ShareIcon /> düğmesine dokun.
              </li>
              <li>
                <b className="text-brand-lime">2.</b> <b>Ana Ekrana Ekle</b>&apos;yi seç.
              </li>
              <li>
                <b className="text-brand-lime">3.</b> Ana ekrandaki <b>FUTBALLION</b> simgesinden aç.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="mt-5 w-full rounded-lg bg-brand-lime py-2.5 font-display font-extrabold italic text-brand-charcoal"
            >
              Tamam
            </button>
          </div>
        </div>
      )}
    </>
  );
}
