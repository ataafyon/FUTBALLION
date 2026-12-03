import { isAdminDemoPath } from "./admin-demo-paths";

export interface MenuItem {
  href: string;
  label: string;
  icon: string;
}

export interface MenuGroup {
  label: string;
  items: readonly MenuItem[];
}

/** Oyunun ana ekranı: logo ve ana sayfa bağlantıları buraya gider. */
export const GAME_HOME_HREF = "/kulup";

// İkonlar: 24×24 çizgi yolları.
const ICON = {
  live: "M3 6h18v12H3zM12 6v12M7 12a2 2 0 1 0 4 0M16 9l3 3-3 3",
  pitch: "M3 5h18v14H3zM12 5v14M3 9h3v6H3m18-6h-3v6h3",
  replay: "M4 12a8 8 0 1 0 3-6.2M4 4v4h4M10 9l5 3-5 3z",
  cube: "m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10 9-5m-9 5L3 7m9 5v10",
  robot: "M8 4h8v6H8zM10 7h1m2 0h1M6 12h12v6H6zM9 18v3m6-3v3M4 13v3m16-3v3",
  training: "M5 20l4-8 3 3 3-6 4 11M5 4h.01",
  news: "M4 5h13v14H6a2 2 0 0 1-2-2V5Zm13 4h3v8a2 2 0 0 1-2 2M8 9h5m-5 4h5",
  stats: "M4 20h16M7 16v-6m5 6V6m5 10v-3",
  compare: "M8 3v18M16 3v18M4 8l4-4 4 4M12 16l4 4 4-4",
  badge: "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm-3 0-2 7 5-3 5 3-2-7",
  season: "M6 3v18M6 4h11l-2 4 2 4H6",
  world: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  members: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 0 2 2 4-4",
};

/** Yalnızca yöneticiye görünen grup. */
const adminGroup: MenuGroup = {
  label: "Yönetici",
  items: [
    { href: "/yonetim/uyeler", label: "Üyelik başvuruları", icon: ICON.members },
    { href: "/yonetim/dunyalar", label: "Dünya ayarları", icon: ICON.world },
  ],
};

const menuGroups: readonly [MenuGroup, ...MenuGroup[]] = [
  {
    label: "Ana",
    items: [
      { href: GAME_HOME_HREF, label: "Kulüp", icon: "M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9Z" },
      { href: "/kadro", label: "Kadro", icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8" },
      { href: "/taktik", label: "Taktik", icon: "m4 4 5 5m0-5L4 9m9 3 6-6m-5 0h5v5M10 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm10 0v4m-2-2h4" },
      { href: "/fikstur", label: "Fikstür", icon: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h2m4 0h2" },
      { href: "/mac/canli", label: "Canlı Maç", icon: ICON.live },
      { href: "/puan-durumu", label: "Puan Durumu", icon: "M4 20h16M7 16v-4m5 4V4m5 12V8" },
    ],
  },
  {
    label: "Maç",
    items: [
      { href: "/mac/izle", label: "2D Maç", icon: ICON.pitch },
      { href: "/mac", label: "Maç Raporu", icon: ICON.replay },
      { href: "/dostluk", label: "Dostluk Maçı", icon: "M7 11l3-3 4 4 3-3M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0" },
      { href: "/mac/3d-demo", label: "3D Saha", icon: ICON.cube },
      { href: "/mac/3d-demo/figur", label: "3D Oyuncu", icon: ICON.robot },
    ],
  },
  {
    label: "Yönetim",
    items: [
      { href: "/antrenman", label: "Antrenman", icon: ICON.training },
      { href: "/tesisler", label: "Tesisler", icon: "M3 12v5c0 2 4 4 9 4s9-2 9-4v-5M21 12c0 2-4 4-9 4s-9-2-9-4 4-4 9-4 9 2 9 4ZM7 8V3l4 2-4 2m10 1V3l4 2-4 2" },
      { href: "/akademi", label: "Akademi", icon: "m2 9 10-5 10 5-10 5-10-5Zm4 2v5c3 3 9 3 12 0v-5m4-2v7" },
      { href: "/transfer", label: "Transfer", icon: "M3 7h18m-4-4 4 4-4 4m4 6H3m4-4-4 4 4 4" },
    ],
  },
  {
    label: "Lig",
    items: [
      { href: "/kupa", label: "Kupa", icon: "M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 3h8m-7 0v-3h6v3" },
      { href: "/haberler", label: "Haberler", icon: ICON.news },
      { href: "/istatistik", label: "İstatistik", icon: ICON.stats },
      { href: "/karsilastir", label: "Karşılaştır", icon: ICON.compare },
      { href: "/rozetler", label: "Rozetler", icon: ICON.badge },
      { href: "/sezon-sonu", label: "Sezon Sonu", icon: ICON.season },
      { href: "/dunya", label: "Dünyalar", icon: ICON.world },
    ],
  },
];

export function getGameMenu(isAdmin: boolean): readonly [MenuGroup, ...MenuGroup[]] {
  if (isAdmin) return [...menuGroups, adminGroup];
  const hideDemoLinks = (group: MenuGroup): MenuGroup => ({
    ...group,
    items: group.items.filter(({ href }) => !isAdminDemoPath(href)),
  });
  const [main, ...rest] = menuGroups;
  return [hideDemoLinks(main), ...rest.map(hideDemoLinks)];
}

const shortcutCount = 4;

export function getMobileMenu([main, ...rest]: readonly [MenuGroup, ...MenuGroup[]]) {
  return {
    shortcuts: main.items.slice(0, shortcutCount),
    moreGroups: [
      { ...main, items: main.items.slice(shortcutCount) },
      ...rest,
    ].filter(({ items }) => items.length > 0),
  };
}
