import { useEffect, useLayoutEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import type { SceneColors } from "../../scene/Field";
import { MIDFIELD } from "../../scene/geometry";
import type { PerimeterClub } from "../perimeter/Perimeter";
import { roofHeight } from "../stands/layout";
import { useStadiumSettings } from "../StadiumSettings";
import { redrawOnTextChange } from "./text";

export type ScoreboardProps = {
  score: string;
  time: string;
  clubs: readonly [PerimeterClub, PerimeterClub];
};

function drawCrest(ctx: CanvasRenderingContext2D, x: number, club: PerimeterClub, colors: SceneColors) {
  ctx.save();
  ctx.translate(x, 133);
  ctx.beginPath();
  ctx.moveTo(-52, 0);
  ctx.lineTo(52, 0);
  ctx.lineTo(46, 66);
  ctx.quadraticCurveTo(38, 91, 0, 109);
  ctx.quadraticCurveTo(-38, 91, -46, 66);
  ctx.closePath();
  ctx.fillStyle = club.primaryColor;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = colors.silver;
  ctx.stroke();
  ctx.fillStyle = colors.charcoal;
  ctx.fillRect(-40, 29, 80, 37);
  ctx.fillStyle = colors.silver;
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(club.shortName, 0, 57, 72);
  ctx.restore();
}

function createDisplay(colors: SceneColors, clubs: ScoreboardProps["clubs"], brand: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-exo2").trim() || "sans-serif";
  const redraw = redrawOnTextChange((score, time) => {
    ctx.fillStyle = colors.charcoal;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = colors.green;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 760, 312);
    ctx.fillStyle = colors.lime;
    ctx.fillRect(306, 9, 156, 5);
    ctx.textAlign = "center";
    ctx.fillStyle = colors.silver;
    ctx.font = `italic 800 43px ${font}`;
    ctx.fillText(brand, 384, 83, 680);
    ctx.font = `800 106px ${font}`;
    ctx.fillText(score, 384, 208, 390);
    ctx.fillStyle = colors.lime;
    ctx.font = `800 50px ${font}`;
    ctx.fillText(time, 384, 278, 350);
    drawCrest(ctx, 116, clubs[0], colors);
    drawCrest(ctx, 652, clubs[1], colors);
    texture.needsUpdate = true;
  });
  return { texture, redraw };
}

export function StadiumScoreboard({ colors, clubs, score, time }: ScoreboardProps & { colors: SceneColors }) {
  const config = useStadiumSettings();
  const brand = config?.scoreboardBrand ?? "FUTBALLION";
  const scale = config?.structure.roofScale ?? 1;
  const display = useMemo(() => scale ? createDisplay(colors, clubs, brand) : null, [colors, clubs, brand, scale]);
  useLayoutEffect(() => { display?.redraw(score, time); }, [display, score, time]);
  useEffect(() => () => display?.texture.dispose(), [display]);

  if (scale === 0) return null;
  return (
    <group name="StadiumScoreboard" position={[MIDFIELD + 16, roofHeight * scale - 3.5, -19]}>
      <mesh>
        <boxGeometry args={[19.2, 8, 0.48]} />
        <meshBasicMaterial color={colors.charcoal} />
      </mesh>
      {display && <mesh position={[0, 0, 0.245]}>
        <planeGeometry args={[19.2, 8]} />
        <meshBasicMaterial map={display.texture} toneMapped={false} />
      </mesh>}
    </group>
  );
}
