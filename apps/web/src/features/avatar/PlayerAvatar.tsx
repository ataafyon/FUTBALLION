// Oyuncu avatarı: sade, yuvarlak hatlı bir figür (yüz detayı az). Forma kulübün kendi renkleri.
// Tüm çizim 100×140'lık alanda; "head" görünümü sadece baş ve omuzları gösterir.
import type { KitColors, PlayerAppearance } from "@futballion/shared";
import { useId, type ReactNode } from "react";
import { FEATURE_COLOR, HAIR_COLORS, pickOption, SHOES, SKIN_TONES } from "./lib/options";

const DEFAULT_KIT: KitColors = { primary: "#1f7a4e", secondary: "#0b3d2e" };

function HairBack({ style, color }: { style: number; color: string }): ReactNode {
  switch (style) {
    case 4: // Uzun
      return <path d="M33 26Q30 6 50 6Q70 6 67 26L69 44Q63 46 61 40L39 40Q37 46 31 44Z" fill={color} />;
    case 5: // Afro
      return <circle cx="50" cy="20" r="20" fill={color} />;
    case 7: // Topuz
      return <circle cx="50" cy="5" r="5.5" fill={color} />;
    default:
      return null;
  }
}

function HairFront({ style, color }: { style: number; color: string }): ReactNode {
  switch (style) {
    case 1: // Kısa
    case 7: // Topuz (ön kısmı kısa saç gibi)
      return <path d="M34 22Q35 7 50 7Q65 7 66 22Q60 14 50 14Q40 14 34 22Z" fill={color} />;
    case 2: // Kirpi
      return <path d="M34 21L36 11L40 15L43 7L47 13L50 5L53 13L57 7L60 15L64 11L66 21Q58 14 50 14Q42 14 34 21Z" fill={color} />;
    case 3: // Dalgalı
      return <path d="M33 24Q32 7 50 7Q68 7 67 24Q64 17 60 19Q57 13 52 17Q47 12 43 17Q38 14 36 20Z" fill={color} />;
    case 4: // Uzun (ön)
      return <path d="M34 23Q35 8 50 8Q65 8 66 23Q61 15 50 15Q39 15 34 23Z" fill={color} />;
    case 5: // Afro (ön)
      return <path d="M35 20Q38 11 50 11Q62 11 65 20Q58 16 50 16Q42 16 35 20Z" fill={color} />;
    case 6: // İbik
      return <path d="M45 21Q44 4 50 1Q56 4 55 21Q50 15 45 21Z" fill={color} />;
    default: // 0: Kel
      return null;
  }
}

function Face({ face, hairColor }: { face: number; hairColor: string }): ReactNode {
  const eyes = (
    <g fill={FEATURE_COLOR}>
      <circle cx="44" cy="24" r="1.7" />
      <circle cx="56" cy="24" r="1.7" />
    </g>
  );
  const line = { fill: "none", stroke: FEATURE_COLOR, strokeWidth: 1.6, strokeLinecap: "round" as const };
  switch (face) {
    case 1: // Gülen
      return (
        <g>
          {eyes}
          <path d="M45 30Q50 35 55 30" {...line} />
        </g>
      );
    case 2: // Kararlı
      return (
        <g>
          {eyes}
          <path d="M40.5 19.5l5 2M59.5 19.5l-5 2M46 31.5h8" {...line} />
        </g>
      );
    case 3: // Şaşkın
      return (
        <g>
          {eyes}
          <path d="M41 19q3-2 6 0M53 19q3-2 6 0" {...line} />
          <circle cx="50" cy="31.5" r="2" fill={FEATURE_COLOR} />
        </g>
      );
    case 4: // Göz kırpan
      return (
        <g>
          <path d="M42 24.5h4" {...line} />
          <circle cx="56" cy="24" r="1.7" fill={FEATURE_COLOR} />
          <path d="M45 30Q50 34 55 30" {...line} />
        </g>
      );
    case 5: // Sakallı
      return (
        <g>
          <path d="M36 27Q37 40 50 41Q63 40 64 27Q61 33 50 34Q39 33 36 27Z" fill={hairColor} />
          {eyes}
          <path d="M46.5 30.5Q50 32.5 53.5 30.5" {...line} />
        </g>
      );
    default: // 0: Sakin
      return (
        <g>
          {eyes}
          <path d="M46 31h8" {...line} />
        </g>
      );
  }
}

export interface PlayerAvatarProps {
  appearance: PlayerAppearance;
  /** Kulübün forması; yoksa marka yeşili. */
  kit?: KitColors;
  /** Ayakkabı seçeneği (0–5). */
  shoe?: number;
  /** Yüklenen vesikalık (veri adresi). Varsa çizilen yüzün yerine geçer. */
  photo?: string;
  /** Formanın üzerindeki numara. */
  shirtNumber?: number;
  /** "full": tüm vücut, "head": baş ve omuzlar (listeler için). */
  variant?: "full" | "head";
  size?: number;
  label?: string;
}

export function PlayerAvatar({
  appearance,
  kit = DEFAULT_KIT,
  shoe = 0,
  photo,
  shirtNumber,
  variant = "full",
  size = 96,
  label = "Oyuncu avatarı",
}: PlayerAvatarProps) {
  const clipId = useId();
  const skin = pickOption(SKIN_TONES, appearance.skinTone).value;
  const hair = pickOption(HAIR_COLORS, appearance.hairColor).value;
  const shoeColor = pickOption(SHOES, shoe).value;
  const style = pickOption([0, 1, 2, 3, 4, 5, 6, 7], appearance.hairStyle);
  const face = pickOption([0, 1, 2, 3, 4, 5], appearance.face);
  const head = variant === "head";
  const viewBox = head ? "25 2 50 50" : "0 -4 100 144";
  const width = head ? size : (size * 100) / 144;

  return (
    <svg viewBox={viewBox} width={width} height={size} role="img" aria-label={label} className="shrink-0">
      {/* Bacaklar, çoraplar ve ayakkabılar */}
      {!head && (
        <g strokeLinecap="round">
          <path d="M41 92L39 124M59 92L61 124" stroke={skin} strokeWidth="11" />
          <path d="M39.3 112L39 124M60.7 112L61 124" stroke={kit.primary} strokeWidth="11.5" />
          <path d="M31 130q0-6 8-6.5q7 0 7 6.5ZM69 130q0-6-8-6.5q-7 0-7 6.5Z" fill={shoeColor} stroke={FEATURE_COLOR} strokeOpacity="0.35" strokeWidth="0.8" />
        </g>
      )}

      {/* Kollar: ten + kısa kollu forma */}
      <g strokeLinecap="round">
        <path d="M31 50L21 84M69 50L79 84" stroke={skin} strokeWidth="10" />
        <path d="M31 49L27.5 61M69 49L72.5 61" stroke={kit.primary} strokeWidth="12" />
      </g>

      {/* Şort */}
      {!head && <path d="M28 78H72L71 97H54L50 89L46 97H29Z" fill={kit.secondary} />}

      {/* Gövde (forma) */}
      <path d="M30 46Q50 38 70 46L73 81Q50 87 27 81Z" fill={kit.primary} />
      <path d="M43 42.5L50 50L57 42.5" fill="none" stroke={kit.secondary} strokeWidth="3" strokeLinejoin="round" />
      {!head && shirtNumber !== undefined && (
        <text
          x="50"
          y="72"
          textAnchor="middle"
          fontSize="15"
          fontWeight="800"
          fill={kit.secondary}
          style={{ fontFamily: "var(--font-exo2), sans-serif" }}
        >
          {shirtNumber}
        </text>
      )}

      {/* Baş */}
      {photo ? (
        <g>
          <defs>
            <clipPath id={clipId}>
              <circle cx="50" cy="24" r="17" />
            </clipPath>
          </defs>
          <image href={photo} x="33" y="7" width="34" height="34" clipPath={`url(#${clipId})`} preserveAspectRatio="xMidYMid slice" />
          <circle cx="50" cy="24" r="17" fill="none" stroke={kit.primary} strokeWidth="1.5" />
        </g>
      ) : (
        <g>
          <HairBack style={style} color={hair} />
          <circle cx="50" cy="24" r="16.5" fill={skin} />
          <HairFront style={style} color={hair} />
          <Face face={face} hairColor={hair} />
        </g>
      )}
    </svg>
  );
}
