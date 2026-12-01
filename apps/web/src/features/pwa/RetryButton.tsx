"use client";

export function RetryButton() {
  return (
    <button type="button" onClick={() => window.location.reload()}
      className="mt-8 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-lime px-6 font-display font-bold uppercase tracking-wide text-brand-charcoal transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-lime sm:w-auto">
      Tekrar dene
    </button>
  );
}
