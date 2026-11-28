import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import "@/features/layout/stadium-theme.css";
import { Wordmark } from "@/features/auth/components/StadiumScreen";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="oyun-sahne flex min-h-dvh flex-1 flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] text-brand-silver">
      <div className="mx-auto my-auto w-full max-w-md">
        <header className="mb-4 text-center sm:mb-6">
          <Link
            href="/"
            aria-label="FUTBALLION ana sayfa"
            className="inline-flex flex-col gap-1 rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-lime"
          >
            <span className="flex items-center gap-2 font-display text-3xl font-extrabold tracking-tight italic">
              <Image src="/brand/arma.webp" alt="" width={268} height={283} priority className="h-10 w-auto sm:h-12" />
              <span><Wordmark /></span>
            </span>
            <span aria-hidden className="ml-12 h-px bg-linear-to-r from-transparent via-brand-lime to-transparent sm:ml-14" />
          </Link>
        </header>
        {children}
      </div>
    </main>
  );
}
