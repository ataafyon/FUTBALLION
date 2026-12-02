"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { getMobileMenu, type getGameMenu } from "./lib/game-menu";

function MenuIcon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-7 shrink-0 md:size-9"
    >
      <path d={path} />
    </svg>
  );
}

const tabClass = "flex h-full w-full items-center justify-center gap-1 px-1 text-center font-display text-xs leading-tight font-extrabold italic hover:bg-brand-green/15 focus-visible:outline-2 focus-visible:-outline-offset-2 max-md:flex-col md:gap-3 md:text-xl";

function GameMenu({ pathname, groups }: { pathname: string; groups: ReturnType<typeof getGameMenu> }) {
  const { shortcuts, moreGroups } = getMobileMenu(groups);
  const moreItems = moreGroups.flatMap(({ items }) => items);
  const moreActive = moreItems.some(({ href }) => href === pathname);
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <nav aria-label="Oyun menüsü" className="fixed inset-x-0 bottom-0 z-10 border-t border-brand-green bg-brand-charcoal/90 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur-md">
      <ul className="grid h-[calc(var(--game-nav-height)_-_1px)] grid-cols-5 divide-x divide-brand-green/50">
        {shortcuts.map(({ href, icon, label }) => (
          <li key={href} className={pathname === href ? "game-nav-active text-brand-charcoal" : undefined}>
            <Link href={href} aria-current={pathname === href ? "page" : undefined} className={tabClass}>
              <MenuIcon path={icon} />
              <span>{label}</span>
            </Link>
          </li>
        ))}
        <li className={moreActive ? "game-nav-active text-brand-charcoal" : undefined}>
          <button type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()} className={tabClass}>
            <MenuIcon path="M5 12h2m4 0h2m4 0h2" />
            <span>Daha fazla</span>
          </button>
        </li>
      </ul>

      <dialog ref={dialog} aria-labelledby="more-menu-heading" className="fixed inset-x-0 top-auto bottom-0 mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-t-xl border border-brand-green bg-brand-charcoal/95 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-brand-silver shadow-xl backdrop:bg-brand-charcoal/75 backdrop-blur-md">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="more-menu-heading" className="font-display text-xl font-extrabold italic">Daha fazla</h2>
          <button type="button" onClick={() => dialog.current?.close()} className="rounded-md border border-brand-green px-3 py-2 text-sm hover:bg-brand-deep">
            Kapat
          </button>
        </div>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {moreItems.map(({ href, icon, label }) => {
            const active = pathname === href;
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? "page" : undefined} onClick={() => dialog.current?.close()}
                  className={`flex h-full min-h-20 flex-col items-center justify-center gap-1 rounded-lg border bg-brand-deep/25 px-1 py-2 text-center font-display text-xs leading-tight font-bold italic shadow-sm hover:bg-brand-deep/80 sm:text-sm ${active ? "border-brand-lime text-brand-lime" : "border-brand-green/60"}`}>
                  <MenuIcon path={icon} />
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </dialog>
    </nav>
  );
}

export function GameNav({ groups }: { groups: ReturnType<typeof getGameMenu> }) {
  const pathname = usePathname();
  return <GameMenu key={pathname} pathname={pathname} groups={groups} />;
}
