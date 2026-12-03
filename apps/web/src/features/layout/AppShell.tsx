import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { FullscreenButton } from "@/features/fullscreen/FullscreenButton";
import { getAdminClient } from "@/features/auth/lib/membership";
import { NotificationPanel } from "@/features/friendlies/NotificationPanel";
import { loadNotifications } from "@/features/friendlies/lib/load-notifications";
import { loadRemoteProfile } from "@/features/profile/lib/load-remote-profile";
import { GameNav } from "./GameNav";
import { GAME_HOME_HREF, getGameMenu } from "./lib/game-menu";
import "./stadium-theme.css";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="oyun-sahne flex flex-1 flex-col text-brand-silver">
      <header className="relative z-20 flex items-center justify-between gap-2 border-b border-brand-green/60 bg-brand-charcoal/85 px-3 shadow-md py-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:px-6">
        <Link href={GAME_HOME_HREF} className="flex shrink-0 items-center gap-1.5 md:gap-3" aria-label="FUTBALLION kulüp ekranı">
          <Image src="/brand/arma.webp" alt="" width={268} height={283} priority className="h-10 w-auto md:h-16" />
          <span aria-hidden className="h-6 w-px bg-brand-green md:h-10" />
          <span className="font-display text-xl font-extrabold italic tracking-tight md:text-4xl lg:text-5xl">
            FUTB<span className="text-brand-lime">A</span>LLION
          </span>
        </Link>
        <div className="flex min-w-0 items-center gap-1 md:gap-3">
          <Suspense><NotificationBell /></Suspense>
          <FullscreenButton className="shrink-0 border-none! bg-transparent! backdrop-blur-none!" />
          <Suspense fallback={<ProfileLink />}><ManagerProfile /></Suspense>
        </div>
      </header>
      <main className="min-w-0 flex-1 px-4 pt-6 pb-[calc(var(--game-nav-height)+env(safe-area-inset-bottom)+1.5rem)] md:px-8 md:pt-8">
        {children}
      </main>
      <Suspense><GameNavigation /></Suspense>
    </div>
  );
}

async function GameNavigation() {
  return <GameNav groups={getGameMenu(Boolean(await getAdminClient()))} />;
}

async function ManagerProfile() {
  const account = await loadRemoteProfile();
  return <ProfileLink name={account?.profile?.displayName || (account ? undefined : "Misafir")} />;
}

function ProfileLink({ name }: { name?: string }) {
  return (
    <Link href="/profil" aria-label={name ? `Profil: ${name}` : "Profil"} className="flex min-w-0 items-center gap-1.5 hover:text-brand-lime md:gap-3">
      <span className="min-w-0 text-right leading-tight">
        {name && <span className="block truncate font-display text-sm font-extrabold italic md:text-xl">{name}</span>}
        <span className="block text-xs">Menajer</span>
      </span>
      <span aria-hidden className="h-7 w-px shrink-0 bg-brand-green" />
      <svg viewBox="0 0 24 24" className="size-6 shrink-0 md:size-9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
      </svg>
    </Link>
  );
}

async function NotificationBell() {
  const notifications = await loadNotifications().catch(() => null);
  return notifications ? (
    <div className="game-notifications shrink-0">
      <NotificationPanel {...notifications} />
    </div>
  ) : null;
}
