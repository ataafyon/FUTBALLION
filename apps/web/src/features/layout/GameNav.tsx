"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/kulup", label: "Kulüp", icon: "M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9Z" },
  { href: "/kadro", label: "Kadro", icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8" },
  { href: "/taktik", label: "Taktik", icon: "m4 4 5 5m0-5L4 9m9 3 6-6m-5 0h5v5M10 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm10 0v4m-2-2h4" },
  { href: "/fikstur", label: "Fikstür", icon: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h2m4 0h2" },
  { href: "/puan-durumu", label: "Puan Durumu", icon: "M4 20h16M7 16v-4m5 4V4m5 12V8" },
  { href: "/transfer", label: "Transfer", icon: "M3 7h18m-4-4 4 4-4 4m4 6H3m4-4-4 4 4 4" },
  { href: "/tesisler", label: "Tesisler", icon: "M3 12v5c0 2 4 4 9 4s9-2 9-4v-5M21 12c0 2-4 4-9 4s-9-2-9-4 4-4 9-4 9 2 9 4ZM7 8V3l4 2-4 2m10 1V3l4 2-4 2" },
] as const;

export function GameNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Oyun menüsü"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-brand-green bg-brand-charcoal pb-[env(safe-area-inset-bottom)] md:static md:w-60 md:shrink-0 md:border-t-0 md:border-r md:p-4"
    >
      <ul className="grid grid-cols-7 md:grid-cols-1 md:gap-1">
        {items.map(({ href, label, icon }) => {
          const active = pathname === href;

          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center gap-1 rounded-lg py-2 text-center text-[0.625rem] leading-tight hover:bg-brand-deep md:flex-row md:gap-3 md:px-3 md:text-left md:text-sm ${active ? "bg-brand-deep text-brand-lime" : "text-brand-silver"}`}
              >
                <span className="rounded-md border border-brand-green p-1">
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
                    <path d={icon} />
                  </svg>
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
