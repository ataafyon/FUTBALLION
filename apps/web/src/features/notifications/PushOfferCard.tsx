"use client";

// GEL-06 (#309): "Maçın başlarken haber verelim mi?" kartı. Sayfa açılınca izin İSTENMEZ;
// kart yalnızca taktik kaydedildikten sonra, izin henüz sorulmamışsa ve kullanıcı kapatmadıysa görünür.
import { useEffect, useState } from "react";
import { currentPushState, enablePush, PUSH_OFFER_KEY } from "./lib/push-client";

const button = "min-h-11 rounded-lg px-4 font-bold";

export function PushOfferCard({ show }: { show: boolean }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!show) return;
    let dismissed = false;
    try { dismissed = window.localStorage.getItem(PUSH_OFFER_KEY) !== null; } catch { /* depolama kapalı */ }
    if (dismissed) return;
    let active = true;
    void currentPushState().then((state) => {
      if (active) setVisible(state === "off" && Notification.permission === "default");
    });
    return () => { active = false; };
  }, [show]);

  if (!visible) return null;

  const close = (answer: "yes" | "no") => {
    try { window.localStorage.setItem(PUSH_OFFER_KEY, answer); } catch { /* depolama kapalı */ }
    setVisible(false);
  };

  return (
    <aside aria-labelledby="push-offer-title" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-lime bg-brand-deep p-3 text-brand-silver">
      <div>
        <p id="push-offer-title" className="font-display text-lg font-extrabold">Maçın başlarken haber verelim mi?</p>
        <p className="text-sm">Taktik kilitlenmeden 15 dk önce, maç başlayınca ve yayın bitince bildirim gelir. Profilinden kapatabilirsin.</p>
      </div>
      <div className="flex gap-2">
        <button type="button" disabled={busy} className={`${button} bg-brand-lime text-brand-charcoal disabled:opacity-60`}
          onClick={async () => {
            setBusy(true);
            try { await enablePush(); } catch { /* izin verilmedi veya desteklenmiyor */ }
            close("yes");
          }}>
          Evet, haber ver
        </button>
        <button type="button" className={`${button} border border-brand-green`} onClick={() => close("no")}>Şimdi değil</button>
      </div>
    </aside>
  );
}
