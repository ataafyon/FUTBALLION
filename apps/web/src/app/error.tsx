"use client"; // Hata sınırları istemci bileşeni olmalı

import { useEffect } from "react";
import { reportClientError } from "@/lib/error-report";
import Image from "next/image";
import Link from "next/link";
import "@/features/layout/stadium-theme.css";

/** Hakem düdüğü (sadece marka renkleri). */
function WhistleIcon() {
  return (
    <svg viewBox="0 0 64 48" className="mx-auto h-14 w-auto" aria-hidden="true">
      <rect x="30" y="10" width="30" height="12" rx="3" className="fill-brand-silver" />
      <circle cx="24" cy="28" r="16" className="fill-brand-silver" />
      <circle cx="24" cy="28" r="6" className="fill-brand-deep" />
      <path d="M 8 8 L 2 2 M 14 6 L 14 0 M 4 16 L -2 16" strokeWidth="2.5" strokeLinecap="round" className="stroke-brand-lime" />
    </svg>
  );
}

/** Oyun dışı sayfalarda (giriş, kulüp kur…) beklenmeyen hata. */
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    reportClientError("react", error);
  }, [error]);

  return (
    <main className="oyun-sahne flex flex-1 items-center justify-center px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <section
        role="alert"
        className="w-full max-w-md rounded-2xl border border-brand-green bg-brand-deep px-6 py-10 text-center"
      >
        <Image src="/brand/arma.webp" alt="FUTBALLION" width={268} height={283} className="mx-auto mb-4 h-12 w-auto" />
        <WhistleIcon />
        <h1 className="mt-4 font-display text-3xl font-extrabold italic uppercase tracking-wide text-brand-silver">
          Faul! Bir şeyler ters gitti
        </h1>
        <p className="mt-3 text-brand-silver">
          Beklenmeyen bir hata oldu. Tekrar dene. Sorun sürerse biraz sonra yeniden gel.
        </p>
        <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-lime px-6 font-display font-bold uppercase tracking-wide text-brand-charcoal transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime sm:w-auto"
          >
            Tekrar dene
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-brand-green px-6 font-display font-bold uppercase tracking-wide text-brand-silver transition hover:bg-brand-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime sm:w-auto"
          >
            Ana sayfa
          </Link>
        </div>
      </section>
    </main>
  );
}
