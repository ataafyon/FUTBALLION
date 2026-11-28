import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { FullscreenButton } from "@/features/fullscreen/FullscreenButton";
import { GameNav } from "./GameNav";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-brand-charcoal text-brand-silver">
      <header className="flex items-center justify-between border-b border-brand-green bg-brand-deep px-4 py-4 md:px-6">
        <Link href="/" className="font-display text-2xl font-extrabold italic tracking-tight text-brand-silver">
          FUTB<span className="text-brand-lime">A</span>LLION
        </Link>
        <div className="flex items-center gap-2">
        <FullscreenButton />
        <Link
          href="/profil"
          aria-label="Profil"
          className="rounded-md border border-brand-green p-1.5 text-brand-silver hover:border-brand-lime hover:text-brand-lime"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
          </svg>
        </Link>
        </div>
      </header>
      <div className="flex flex-1">
        <Suspense>
          <GameNav />
        </Suspense>
        <main className="min-w-0 flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
