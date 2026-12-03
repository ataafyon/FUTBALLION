"use client";

// Kullanım:
//   const toast = useToast();
//   toast.success("Taktik kaydedildi");   toast.error("Teklifin geçildi!");   toast.info("İnşaat tamamlandı");
// Provider app/layout.tsx içinde tüm sayfaları sarar.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addToast, removeToast, TOAST_DURATION_MS, type Toast, type ToastKind } from "./lib/queue";

export interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** Bildirim kimlikleri için artan sayaç (sadece tarayıcıda kullanılır). */
let nextToastId = 1;

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast, ToastProvider içinde kullanılmalı (app/layout.tsx).");
  return api;
}

// Sadece marka renkleri (docs/BRAND.md). Hata için kırmızı yok: gümüş çerçeve + "!".
const KIND_STYLE: Record<ToastKind, { icon: string; iconClass: string; border: string; label: string }> = {
  success: { icon: "✓", iconClass: "bg-brand-lime text-brand-charcoal", border: "border-brand-lime/60", label: "Başarılı" },
  error: { icon: "!", iconClass: "border border-brand-silver text-brand-silver", border: "border-brand-silver/60", label: "Hata" },
  info: { icon: "i", iconClass: "bg-brand-green text-brand-silver", border: "border-brand-green", label: "Bilgi" },
};

function ToastItem({ toast, onClose }: { toast: Toast; onClose: (id: number) => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onClose(toast.id), TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [toast.id, onClose]);

  const style = KIND_STYLE[toast.kind];
  return (
    <li
      role={toast.kind === "error" ? "alert" : "status"}
      className={`pointer-events-auto flex items-center gap-3 rounded-xl border ${style.border} bg-brand-deep px-3 py-2.5 shadow-lg shadow-brand-charcoal/60`}
    >
      <span
        aria-hidden
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-display text-sm font-extrabold ${style.iconClass}`}
      >
        {style.icon}
      </span>
      <p className="min-w-0 flex-1 text-sm text-brand-silver">
        <span className="sr-only">{style.label}: </span>
        {toast.message}
      </p>
      <button
        type="button"
        onClick={() => onClose(toast.id)}
        aria-label="Bildirimi kapat"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-brand-silver hover:bg-brand-green/40 focus-visible:outline-2 focus-visible:outline-brand-lime"
      >
        ×
      </button>
    </li>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const close = useCallback((id: number) => setToasts((q) => removeToast(q, id)), []);

  const api = useMemo<ToastApi>(() => {
    const push = (kind: ToastKind) => (message: string) => {
      const id = nextToastId++;
      setToasts((q) => addToast(q, { id, kind, message }));
    };
    return { success: push("success"), error: push("error"), info: push("info") };
  }, []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Telefonda altta (menünün üstünde), masaüstünde sağ üstte. */}
      <ol
        aria-live="polite"
        aria-label="Bildirimler"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex flex-col gap-2 md:inset-x-auto md:top-4 md:right-4 md:bottom-auto md:w-80"
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onClose={close} />
        ))}
      </ol>
    </ToastContext.Provider>
  );
}
