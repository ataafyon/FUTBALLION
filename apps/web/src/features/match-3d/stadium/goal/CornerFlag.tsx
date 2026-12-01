import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { CanvasTexture, DoubleSide, PlaneGeometry, SRGBColorSpace } from "three";
import { PITCH_WIDTH } from "../../scene/geometry";
import { useStadiumSettings } from "../StadiumSettings";
import { CORNERS } from "./goal-layout";

function flagTexture(background: string, foreground: string, crest?: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = foreground;
  ctx.textAlign = "center";
  ctx.font = "italic 900 36px sans-serif";
  if (crest) {
    ctx.beginPath();
    ctx.moveTo(88, 9);
    ctx.lineTo(168, 9);
    ctx.lineTo(161, 47);
    ctx.quadraticCurveTo(156, 58, 128, 67);
    ctx.quadraticCurveTo(100, 58, 95, 47);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = background;
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(crest, 128, 39, 65);
    ctx.fillStyle = foreground;
  } else {
    ctx.fillText("///", 128, 57, 200);
  }
  ctx.font = "italic 900 28px sans-serif";
  ctx.fillText("FUTBALLION", 128, 95, 235);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export function CornerFlags({ lime, charcoal, silver, lowQuality }: {
  lime: string; charcoal: string; silver: string; lowQuality: boolean;
}) {
  const flag = useStadiumSettings()?.cornerFlag;
  const map = useMemo(() => flagTexture(flag?.background ?? charcoal, flag?.foreground ?? lime, flag?.crest), [lime, charcoal, flag]);
  const geometry = useMemo(() => new PlaneGeometry(0.46, 0.30, lowQuality ? 1 : 12, 1), [lowQuality]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => map.dispose(), [map]);
  useFrame(({ clock }) => {
    if (lowQuality) return;
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i) / 0.46 + 0.5;
      position.setZ(i, u * 0.055 * Math.sin(clock.elapsedTime * 3.4 - u * 5));
    }
    position.needsUpdate = true;
  });

  return CORNERS.map(([x, y, z]) => (
    <group key={`${x}-${z}`} position={[x, y, z]} rotation-y={z === PITCH_WIDTH ? Math.PI / 5 : -Math.PI / 5}>
      <mesh position-y={0.8}>
        <cylinderGeometry args={[0.023, 0.023, 1.6, 8]} />
        <meshStandardMaterial color={silver} />
      </mesh>
      <mesh geometry={geometry} position={[0.23, 1.45, 0]}>
        <meshBasicMaterial map={map} side={DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  ));
}
