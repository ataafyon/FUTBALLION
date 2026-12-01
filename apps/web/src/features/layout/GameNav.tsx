"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { getGameMenu, getMobileMenu, type MenuGroup, type MenuItem } from "./lib/game-menu";

function MenuIcon({ path }: { path: string }) {
  return (
    <span className="rounded-md border border-brand-green bg-black/40 p-1">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4 md:size-5"
      >
        <path d={path} />
      </svg>
    </span>
  );
}

function MenuLink({
  item, pathname, compact = false, onNavigate,
}: {
  item: MenuItem;
  pathname: string;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const active = pathname === item.href;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onNavigate={onNavigate}
      className={`flex items-center rounded-lg py-2 hover:bg-brand-deep/60 ${compact ? "h-full flex-col gap-1 rounded-b-none text-center font-display text-xs leading-tight font-bold italic" : "gap-3 px-3 text-sm"} ${active ? (compact ? "bg-gradient-to-b from-brand-green/45 to-brand-deep/30 text-brand-lime shadow-[inset_0_2px_0_var(--color-brand-lime),0_-8px_20px_-10px_var(--color-brand-lime)]" : "bg-brand-deep text-brand-lime") : compact ? "text-white" : "text-brand-silver"}`}
    >
      <MenuIcon path={item.icon} />
      {item.label}
    </Link>
  );
}

function GroupedMenu({
  groups, pathname, onNavigate,
}: {
  groups: readonly MenuGroup[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return groups.map(({ label, items }) => (
    <div key={label} className="mb-4 last:mb-0">
      <h2 className="mb-1 px-3 font-display text-xs font-bold text-brand-silver">{label}</h2>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.href}>
            <MenuLink item={item} pathname={pathname} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>
    </div>
  ));
}

function MobileMenu({ pathname, groups }: { pathname: string; groups: ReturnType<typeof getGameMenu> }) {
  const { shortcuts, moreGroups } = getMobileMenu(groups);
  const dialog = useRef<HTMLDialogElement>(null);
  const active = moreGroups.some(({ items }) => items.some(({ href }) => href === pathname));

  return (
    <nav
      aria-label="Oyun menüsü"
      className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-b from-black/75 to-black/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-brand-lime before:to-transparent before:content-[''] md:hidden"
    >
      <ul className="grid grid-cols-5">
        {shortcuts.map((item) => (
          <li key={item.href}>
            <MenuLink item={item} pathname={pathname} compact />
          </li>
        ))}
        <li>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => dialog.current?.showModal()}
            className={`flex h-full w-full flex-col items-center gap-1 rounded-lg rounded-b-none py-2 font-display text-xs leading-tight font-bold italic hover:bg-brand-deep/60 ${active ? "bg-gradient-to-b from-brand-green/45 to-brand-deep/30 text-brand-lime shadow-[inset_0_2px_0_var(--color-brand-lime)]" : "text-white"}`}
          >
            <MenuIcon path="M5 12h1m5 0h1m5 0h1" />
            Daha fazla
          </button>
        </li>
      </ul>

      <dialog
        ref={dialog}
        aria-labelledby="more-menu-heading"
        className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-xl border border-brand-green bg-brand-charcoal px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-brand-silver backdrop:bg-brand-charcoal/75"
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="more-menu-heading" className="font-display text-lg font-bold">Daha fazla</h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="rounded-md border border-brand-green px-3 py-2 text-sm hover:bg-brand-deep"
          >
            Kapat
          </button>
        </div>
        <GroupedMenu groups={moreGroups} pathname={pathname} onNavigate={() => dialog.current?.close()} />
      </dialog>
    </nav>
  );
}

export function GameNav({ groups }: { groups: ReturnType<typeof getGameMenu> }) {
  const pathname = usePathname();

  return (
    <>
      <MobileMenu key={pathname} pathname={pathname} groups={groups} />
      <nav
        aria-label="Oyun menüsü"
        className="hidden w-60 shrink-0 border-r border-brand-green/60 bg-black/60 p-4 backdrop-blur-md md:block"
      >
        <GroupedMenu groups={groups} pathname={pathname} />
      </nav>
    </>
  );
}
