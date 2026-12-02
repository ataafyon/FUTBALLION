import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { FullscreenButton } from "@/features/fullscreen/FullscreenButton";
import { getAdminClient } from "@/features/auth/lib/membership";
import { NotificationPanel } from "@/features/friendlies/NotificationPanel";
import { loadNotifications } from "@/features/friendlies/lib/load-notifications";
import { GameNav } from "./GameNav";
import { GAME_HOME_HREF, getGameMenu } from "./lib/game-menu";
import "./stadium-theme.css";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="oyun-sahne flex flex-1 flex-col text-brand-silver">
      <header className="relative flex items-center justify-between bg-gradient-to-b from-black/80 to-black/40 px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:px-6">
        <Link href={GAME_HOME_HREF} className="flex items-center gap-3" aria-label="FUTBALLION kulüp ekranı">
          <Image src="/brand/arma.webp" alt="" width={268} height={283} priority className="h-11 w-auto drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]" />
          <span aria-hidden className="h-8 w-px bg-brand-green" />
          <span className="font-display text-2xl font-extrabold italic tracking-tight text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.7)]">
            FUTB<span className="text-brand-lime">A</span>LLION
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Suspense><MembershipBadge /></Suspense>
          <Suspense><NotificationBell /></Suspense>
          <FullscreenButton />
          <Link
            href="/profil"
            aria-label="Profil"
            className="rounded-md border border-brand-green bg-black/50 p-1.5 text-white hover:border-brand-lime hover:text-brand-lime"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
            </svg>
          </Link>
        </div>
        {/* Alt kenarda ortası parlayan lime çizgi. */}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-brand-lime to-transparent opacity-80" />
      </header>
      <div className="flex flex-1">
        <Suspense>
          <GameNavigation />
        </Suspense>
        <main className="min-w-0 flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

async function GameNavigation() {
  return <GameNav groups={getGameMenu(Boolean(await getAdminClient()))} />;
}

async function MembershipBadge() {
  const client = await getAdminClient();
  if (!client) return null;
  const { count, error } = await client.from("profiles")
    .select("id", { count: "exact", head: true }).eq("approval_status", "pending");

  return (
    <Link href="/yonetim/uyeler" className="rounded-md bg-brand-deep px-2 py-1 text-sm font-semibold text-brand-lime">
      {error ? "Üyelik başvuruları" : `Onay bekleyen: ${count ?? 0}`}
    </Link>
  );
}

async function NotificationBell() {
  const notifications = await loadNotifications().catch(() => null);
  return notifications ? <NotificationPanel {...notifications} /> : null;
}
