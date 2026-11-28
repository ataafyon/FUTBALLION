export interface MenuItem {
  href: string;
  label: string;
  icon: string;
}

export interface MenuGroup {
  label: string;
  items: readonly MenuItem[];
}

export const menuGroups: readonly [MenuGroup, ...MenuGroup[]] = [
  {
    label: "Ana",
    items: [
      { href: "/kulup", label: "Kulüp", icon: "M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9Z" },
      { href: "/kadro", label: "Kadro", icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8" },
      { href: "/taktik", label: "Taktik", icon: "m4 4 5 5m0-5L4 9m9 3 6-6m-5 0h5v5M10 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm10 0v4m-2-2h4" },
      { href: "/fikstur", label: "Fikstür", icon: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h2m4 0h2" },
      { href: "/puan-durumu", label: "Puan Durumu", icon: "M4 20h16M7 16v-4m5 4V4m5 12V8" },
    ],
  },
  {
    label: "Yönetim",
    items: [
      { href: "/tesisler", label: "Tesisler", icon: "M3 12v5c0 2 4 4 9 4s9-2 9-4v-5M21 12c0 2-4 4-9 4s-9-2-9-4 4-4 9-4 9 2 9 4ZM7 8V3l4 2-4 2m10 1V3l4 2-4 2" },
      { href: "/transfer", label: "Transfer", icon: "M3 7h18m-4-4 4 4-4 4m4 6H3m4-4-4 4 4 4" },
    ],
  },
];

const mobileShortcutCount = 4;

export function getMobileMenu([main, ...rest]: readonly [MenuGroup, ...MenuGroup[]]) {
  return {
    shortcuts: main.items.slice(0, mobileShortcutCount),
    moreGroups: [
      { ...main, items: main.items.slice(mobileShortcutCount) },
      ...rest,
    ].filter(({ items }) => items.length > 0),
  };
}
