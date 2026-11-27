import Link from "next/link";
import type { ReactNode } from "react";
import { GameNav } from "./GameNav";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-brand-charcoal text-brand-silver">
      <header className="border-b border-brand-green bg-brand-deep px-4 py-4 md:px-6">
        <Link href="/" className="font-display text-2xl font-extrabold italic tracking-tight text-white">
          FUTB<span className="text-brand-lime">A</span>LLION
        </Link>
      </header>
      <div className="flex flex-1">
        <GameNav />
        <main className="min-w-0 flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
