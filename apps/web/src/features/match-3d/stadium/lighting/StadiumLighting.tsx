import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, Float32BufferAttribute, type LineSegments } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { SceneColors } from "../../scene/Field";
import { FollowShadow } from "../../scene/FollowShadow";
import type { Lighting, Weather } from "./environment";
import { stadiumQuality } from "../../quality/quality";
import { useStadiumSettings } from "../StadiumSettings";
import { createRain, lightPresets } from "./visuals";

function Rain({ seed, color }: { seed: number; color: string }) {
  const drops = useMemo(() => createRain(seed), [seed]);
  const lines = useRef<LineSegments>(null);
  useFrame(({ clock }) => {
    if (lines.current) lines.current.position.y = -(clock.elapsedTime * 14 % 6);
  });
  return (
    <lineSegments ref={lines} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[drops, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={0.26} depthWrite={false} />
    </lineSegments>
  );
}

const towers = [[-75, -58], [75, -58], [-75, 58], [75, 58]] as const;

function FloodlightTowers({ colors, daylight }: { colors: SceneColors; daylight: boolean }) {
  const geometry = useMemo(() => {
    const parts = towers.flatMap(([x, z]) => {
      const yaw = Math.atan2(-x, -z);
      const make = (width: number, height: number, depth: number, dx: number, y: number, dz: number, color: string) => {
        const part = new BoxGeometry(width, height, depth);
        const rgb = new Color(color).toArray();
        const count = part.getAttribute("position").count;
        part.setAttribute("color", new Float32BufferAttribute(Array.from({ length: count }, () => rgb).flat(), 3));
        return part.translate(dx, y, dz).rotateY(yaw).translate(x, 0, z);
      };
      const lamps = [-0.34, 0.34].flatMap((dy) => [-1.6, 0, 1.6].map((dx) =>
        make(1.35, 0.54, 0.05, dx, 26 + dy, 0.22, daylight ? colors.green : colors.silver)));
      return [make(0.55, 26, 0.55, 0, 13, 0, colors.charcoal), make(4.8, 1.6, 0.4, 0, 26, 0, colors.deep), ...lamps];
    });
    const merged = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    return merged;
  }, [colors, daylight]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>;
}

export function StadiumLighting({ colors, lighting, weather, lowQuality, rainSeed }: {
  colors: SceneColors;
  lighting: Lighting;
  weather: Weather;
  lowQuality: boolean;
  rainSeed?: number;
}) {
  const config = useStadiumSettings();
  const scale = config?.structure.lights ?? 1;
  const shadows = config ? stadiumQuality[config.quality].shadows : !lowQuality;
  const preset = lightPresets[lighting];
  const sky = useMemo(() => new Color(colors.charcoal).lerp(new Color(colors.silver),
    preset.sky + (weather === "fog" ? 0.12 : 0)), [colors, preset, weather]);
  const overcast = weather !== "clear";
  return (
    <>
      <color attach="background" args={[sky]} />
      {weather === "fog" && <fog attach="fog" args={[sky, 48, 170]} />}
      <hemisphereLight args={[colors.silver, colors.deep, preset.fill + (overcast ? 0.2 : 0)]} />
      <directionalLight position={[48, 38, 32]} color={colors.silver} intensity={preset.cross * scale} />
      <directionalLight position={[-45, 75, -55]} color={colors.silver}
        intensity={(shadows ? preset.key : preset.key + 1.25) * scale} />
      {shadows && <FollowShadow color={colors.silver} />}
      <FloodlightTowers colors={colors} daylight={lighting === "day"} />
      {weather === "rain" && rainSeed !== undefined && <Rain seed={rainSeed} color={colors.silver} />}
    </>
  );
}
