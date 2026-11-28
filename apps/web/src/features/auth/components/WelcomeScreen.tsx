import type { DesignedCrest } from "@futballion/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { ClubCrest } from "@/features/crest/components/ClubCrest";
import { StadiumScreen, Wordmark } from "./StadiumScreen";

const crest: DesignedCrest = {
  type: "designed",
  shape: "shield",
  pattern: "solid",
  symbol: "lion",
  primaryColor: "#0b3d2e",
  secondaryColor: "#1f7a4e",
  accentColor: "#a6ff4d",
  text: "",
};

const buttonClass = "flex min-h-16 items-center justify-center gap-3 rounded-xl border px-5 font-display text-xl font-extrabold italic focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-lime";

function LinedText({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`flex items-center justify-center gap-3 before:h-px before:w-6 before:bg-brand-lime/60 after:h-px after:w-6 after:bg-brand-lime/60 sm:before:w-12 sm:after:w-12 ${className}`}>
      {children}
    </p>
  );
}

function UserIcon({ plus = false }: { plus?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
      <circle cx="9" cy="7" r="3.5" />
      <path d="M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2" />
      {plus && <path d="M19 8v6m-3-3h6" />}
    </svg>
  );
}

export function WelcomeScreen() {
  return (
    <StadiumScreen>
      <div className="w-full max-w-3xl text-center">
        <div className="mx-auto flex w-fit flex-col items-center drop-shadow-[0_0_18px_var(--color-brand-green)]">
          <svg aria-hidden="true" viewBox="0 0 48 28" className="h-7 w-12 fill-brand-gold">
            <path d="m4 6 11 7L24 1l9 12 11-7-4 16H8zm4 18h32v3H8z" />
          </svg>
          <ClubCrest crest={crest} name="FUTBALLION" size={124} />
        </div>
        <h1 className="mt-3 font-display text-[clamp(2.35rem,10vw,7rem)] leading-none font-extrabold tracking-tight italic">
          <Wordmark />
        </h1>
        <LinedText className="mt-3 text-[0.65rem] font-semibold tracking-[0.24em] sm:text-xs sm:tracking-[0.38em]">
          FOOTBALL MANAGEMENT
        </LinedText>
        <p className="mt-7 inline-block -skew-x-12 border border-brand-lime/75 px-4 py-2.5 font-display text-xs font-extrabold tracking-wider text-brand-lime shadow-[0_0_20px_-6px_var(--color-brand-lime)] sm:px-8 sm:text-base">
          <span className="block skew-x-12 italic">EŞİT BAŞLA. EFSANE BİTİR.</span>
        </p>
        <LinedText className="mt-10 text-sm font-semibold sm:text-base">FUTBALLION&apos;a hoş geldin</LinedText>
        <div className="mx-auto mt-5 grid max-w-lg gap-4 sm:grid-cols-2">
          <Link href="/giris" className={`${buttonClass} border-brand-silver/70 bg-brand-charcoal hover:border-brand-lime hover:text-brand-lime`}>
            <UserIcon /> GİRİŞ YAP
          </Link>
          <Link href="/kayit" className={`${buttonClass} border-brand-lime bg-brand-lime text-brand-charcoal shadow-[0_0_24px_-7px_var(--color-brand-lime)] hover:bg-brand-lime/85`}>
            <UserIcon plus /> KAYIT OL
          </Link>
        </div>
        {/* Geçici: giriş/kayıt sunucuya bağlanana kadar (#3, #4) oyunu denemek için. Sonra kaldırılacak. */}
        <Link href="/kulup" className="mt-6 inline-block text-sm text-brand-silver/70 underline underline-offset-4 hover:text-brand-lime">
          Şimdilik giriş yapmadan dene →
        </Link>
        <Link href="/nasil-oynanir" className="mx-auto mt-3 block w-fit text-sm text-brand-silver underline underline-offset-4 hover:text-brand-lime focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-lime">
          Nasıl oynanır?
        </Link>
      </div>
    </StadiumScreen>
  );
}
