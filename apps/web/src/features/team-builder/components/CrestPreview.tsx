// Geçici, basit arma önizlemesi. Gerçek logo editörü #12 (K11) ile gelecek.
export function CrestPreview({
  shortName,
  primary,
  secondary,
  size = 96,
}: {
  shortName: string;
  primary: string;
  secondary: string;
  size?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${shortName || "Kulüp"} arması`}>
      <path d="M50 4 90 18v30c0 26-18 41-40 48C28 89 10 74 10 48V18Z" fill={primary} stroke={secondary} strokeWidth="5" />
      <path d="M50 4 90 18v30c0 26-18 41-40 48Z" fill={secondary} opacity="0.25" />
      <text
        x="50"
        y="60"
        textAnchor="middle"
        fontSize="24"
        fontWeight="800"
        fontStyle="italic"
        fill={secondary}
        style={{ fontFamily: "var(--font-exo2), sans-serif" }}
      >
        {shortName || "???"}
      </text>
    </svg>
  );
}
