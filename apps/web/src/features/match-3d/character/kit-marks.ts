import { CanvasTexture, LinearFilter } from "three";
import { A_POSE_ANGLE, BIND, CUFF_DISTANCE, REGION, SHORT_HEM_Y, SOCK_TOP_Y } from "./dims";
import type { CharacterConfiguration } from "./config";

const TILE = 128;
const COLUMNS = 8;

/** Her satırdaki oyuncu numarası, arma ve rol bitleri tek dokuya yazılır. */
export function createKitMarks(configs: readonly CharacterConfiguration[]) {
  const canvas = document.createElement("canvas");
  canvas.width = TILE * COLUMNS;
  canvas.height = TILE * Math.max(1, Math.ceil(configs.length / COLUMNS));
  const ctx = canvas.getContext("2d")!;
  configs.forEach(({ number, role, kit }, index) => {
    ctx.save();
    ctx.translate((index % COLUMNS) * TILE, Math.floor(index / COLUMNS) * TILE);
    const striped = kit.pattern === "vertical_stripes";
    ctx.fillStyle = `rgb(${striped ? 255 : 0}, ${role === "captain" ? 255 : 0}, ${role === "coach" ? 255 : 0})`;
    ctx.fillRect(0, 0, 2, 2);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (number !== undefined && Number.isInteger(number) && number >= 0 && number <= 99) {
      ctx.font = "bold 66px sans-serif";
      ctx.fillText(String(number), 64, 43);
    }
    ctx.font = "italic bold 31px sans-serif";
    ctx.fillText("F", 30, 103);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(85, 91);
    ctx.lineTo(109, 91);
    ctx.lineTo(106, 109);
    ctx.lineTo(97, 117);
    ctx.lineTo(88, 109);
    ctx.closePath();
    ctx.stroke();
    ctx.fillRect(95, 96, 4, 12);
    ctx.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

export const kitFragment = `
  uniform sampler2D kitMarks;
  varying vec3 kitPoint;

  vec4 markAt(vec2 uv) {
    int row = paletteCell.y;
    vec2 tile = vec2(float(row % 8), float(row / 8)) * 128.0;
    vec2 pixel = tile + clamp(uv, 0.0, 1.0) * 127.0 + 0.5;
    return texture(kitMarks, pixel / vec2(textureSize(kitMarks, 0)));
  }

  float ink(vec2 p, vec2 center, vec2 size, vec2 origin, vec2 span) {
    vec2 uv = (p - center) / size + 0.5;
    if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
    return markAt(origin + uv * span).a;
  }

  vec3 kitColor(vec3 color) {
    int region = paletteCell.x;
    vec3 p = kitPoint;
    vec3 flags = markAt(vec2(0.0)).rgb;
    vec3 shorts = texelFetch(characterAtlas, ivec2(${REGION.shorts}, paletteCell.y), 0).rgb;
    vec3 shirt = texelFetch(characterAtlas, ivec2(${REGION.torso}, paletteCell.y), 0).rgb;
    vec3 trim = flags.r > 0.5 ? min(shirt * 1.5, vec3(1.0)) : mix(shirt, vec3(0.9), 0.35);
    float greenBand = smoothstep(0.0, 0.004, p.y - (${SOCK_TOP_Y} - 0.033));
    if (region == 1) {
      if (flags.r > 0.5) {
        float stripe = abs(fract(p.x / 0.18 + 0.5) - 0.5);
        color = mix(color, shorts, smoothstep(0.22, 0.24, stripe));
      }
      vec2 face = vec2(p.x * sign(p.z), -p.y);
      float number = ink(face, vec2(0.0, -0.93), vec2(0.30, 0.19), vec2(0.02), vec2(0.96, 0.58));
      float crest = 0.0;
      if (p.z > 0.0) {
        float collar = abs(p.y - 1.177 - abs(p.x) * 0.64);
        if (flags.b < 0.5 && abs(p.x) < 0.13 && collar < 0.013) color = trim;
        crest = ink(face, vec2(-0.143, -1.12), vec2(0.075, 0.09), vec2(0.09, 0.65), vec2(0.29, 0.34));
        if (flags.b < 0.5) crest = max(crest, ink(face, vec2(0.142, -1.12),
          vec2(0.077, 0.09), vec2(0.62, 0.65), vec2(0.29, 0.34)));
      }
      vec3 printColor = dot(shirt, vec3(0.2126, 0.7152, 0.0722)) > 0.65 ? vec3(0.025) : vec3(0.93);
      return mix(color, printColor, max(number, crest) * smoothstep(0.07, 0.12, abs(p.z)));
    }
    if ((region == ${REGION.sleeve} || region == ${REGION.arm}) && flags.b > 0.5) {
      bool seam = abs(p.z) < 0.008 && abs(p.x) > 0.28;
      return seam ? vec3(0.62) : shorts;
    }
    if (region == ${REGION.sleeve}) {
      if (flags.g > 0.5 && p.x > 0.0 && p.y > 1.055 && p.y < 1.115) return vec3(0.95, 0.73, 0.025);
      float along = (abs(p.x) - ${BIND.upperarm_l[0]}) * ${Math.sin(A_POSE_ANGLE)}
        + (${BIND.upperarm_l[1]} - p.y) * ${Math.cos(A_POSE_ANGLE)};
      return mix(color, trim, smoothstep(${CUFF_DISTANCE} - 0.032, ${CUFF_DISTANCE} - 0.026, along));
    }
    if ((region == 5 || region == 6) && flags.b > 0.5) return shorts;
    if (region == ${REGION.sock}) color = mix(color, trim, greenBand);
    if (region == ${REGION.shortLeg} && p.x < 0.0 && p.z > 0.045) {
      float number = ink(vec2(p.x, -p.y), vec2(-0.177, -(${SHORT_HEM_Y} + 0.055)),
        vec2(0.12, 0.095), vec2(0.02), vec2(0.96, 0.58));
      return mix(color, vec3(0.93), number);
    }
    if (region == 7) {
      float slash = p.z - p.y * 0.6;
      if (p.y < 0.018) return color * 0.18;
      if (abs(p.x) > 0.222 && (abs(slash - 0.021) < 0.008 || abs(slash - 0.051) < 0.008)) return vec3(0.18, 0.52, 0.045);
    }
    return color;
  }
`;
