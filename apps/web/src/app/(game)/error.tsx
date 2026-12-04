"use client"; // Hata sınırları istemci bileşeni olmalı

import { useEffect } from "react";
import { reportClientError } from "@/lib/error-report";

/** Oyun sayfalarında beklenmeyen hata. Menü (AppShell) yerinde kalır, sadece içerik değişir. */
export default function GameError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    reportClientError("react", error);
  }, [error]);

  return (
    <section
      role="alert"
      className="mx-auto max-w-xl rounded-2xl border border-brand-green bg-brand-deep px-6 py-10 text-center"
    >
      <svg viewBox="0 0 64 48" className="mx-auto h-14 w-auto" aria-hidden="true">
        <rect x="30" y="10" width="30" height="12" rx="3" className="fill-brand-silver" />
        <circle cx="24" cy="28" r="16" className="fill-brand-silver" />
        <circle cx="24" cy="28" r="6" className="fill-brand-deep" />
        <path d="M 8 8 L 2 2 M 14 6 L 14 0 M 4 16 L -2 16" strokeWidth="2.5" strokeLinecap="round" className="stroke-brand-lime" />
      </svg>
      <h1 className="mt-4 font-display text-2xl font-extrabold italic uppercase tracking-wide text-brand-silver sm:text-3xl">
        Oyun durdu!
      </h1>
      <p className="mt-3 text-brand-silver">
        Bu sayfa yüklenirken bir hata oldu. Hakem düdüğü çaldı, ama maç devam edebilir.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-8 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-lime px-6 font-display font-bold uppercase tracking-wide text-brand-charcoal transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime sm:w-auto"
      >
        Tekrar dene
      </button>
    </section>
  );
}
