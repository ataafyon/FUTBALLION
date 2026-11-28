import Link from "next/link";
import type { ReactNode } from "react";
import { StadiumScreen, Wordmark } from "@/features/auth/components/StadiumScreen";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <StadiumScreen>
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <Link href="/" className="rounded font-display text-3xl font-extrabold tracking-tight italic focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-lime">
            <Wordmark />
          </Link>
        </div>
        {children}
      </div>
    </StadiumScreen>
  );
}
