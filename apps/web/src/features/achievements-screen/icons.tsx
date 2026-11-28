// Rozet ikonları: ince çizgili (outline) SVG, 24×24 (docs/BRAND.md → İkonlar).
// Anahtarlar @futballion/achievements tanımlarındaki `icon` adlarıdır.

const PATHS: Record<string, string> = {
  flag: "M5 21V4m0 0h11l-2 4 2 4H5",
  house: "M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10",
  plane: "M10 14 3 12l1-2 8 1 5-6c1-1 3-1 3 0s0 2-1 3l-6 5 1 8-2 1-2-7-4 4v3l-2 1-1-4-4-1 1-2h3l4-4",
  handshake: "M2 12l4-4 4 2 3-2 4 1 5 3M2 12l5 5m15-3-5 4-3-2-2 2-3-2-2 2-2-3m9-4-3 3",
  shield: "M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9Z",
  "cloud-rain": "M7 15a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1A4 4 0 0 1 17 15H7Zm1 3-1 3m5-3-1 3m5-3-1 3",
  zap: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z",
  medal: "M8 2l3 6m5-6-3 6M12 22a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm0-8v4",
  target: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-4a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm0-4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  "shield-check": "M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9Zm-3-10 2 2 4-4",
  flame: "M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 9 0 4 3 7 7 7Z",
  "brick-wall": "M3 4h18v16H3zM3 9h18M3 15h18M9 4v5m6 0v6m-6 0v5",
  crown: "M3 18h18M4 16 3 7l5 4 4-6 4 6 5-4-1 9H4Z",
  "life-buoy": "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-6a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 5l4 4m6 6 4 4m0-14-4 4m-6 6-4 4",
  "arrow-up": "M12 20V4m-7 7 7-7 7 7",
  trophy: "M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4Zm0 2H4v1a3 3 0 0 0 3 3m10-4h3v1a3 3 0 0 1-3 3",
  hammer: "M14 7 4 17l3 3 10-10m-3-3 3-3 4 4-3 3m-4-4 4 4",
  wrench: "M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 0-2-2Z",
  landmark: "M3 21h18M4 10h16M12 3l9 5H3l9-5ZM6 10v8m4-8v8m4-8v8m4-8v8",
  dumbbell: "M6 6v12M3 9v6m15-9v12m3-9v6M6 12h12",
  lock: "M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3",
};

export function AchievementIcon({ name, className = "h-6 w-6" }: { name: string; className?: string }) {
  const d = PATHS[name] ?? PATHS.medal;
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}

export const ICON_NAMES = Object.keys(PATHS);
