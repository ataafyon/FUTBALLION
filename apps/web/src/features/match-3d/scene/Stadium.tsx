import { useMemo } from "react";
import type { SceneColors } from "./Field";
import { CENTER, MIDFIELD, PITCH_LENGTH, PITCH_WIDTH } from "./geometry";
import { Perimeter, type PerimeterConfig } from "../stadium/perimeter/Perimeter";
import { rowCount, standSeats, type CrowdDensity } from "../stadium/stands/layout";
import { StadiumCrowd, type CrowdFrame } from "../stadium/stands/StadiumCrowd";
import { StadiumRoof } from "../stadium/stands/StadiumRoof";
import { useStadiumSettings } from "../stadium/StadiumSettings";
import { StadiumStand } from "../stadium/stands/StadiumStand";

export function Stadium({ colors, lowQuality, openRoof, teamColors, perimeter, crowdDensity = "high", readCrowdFrame }: {
  colors: SceneColors;
  lowQuality: boolean;
  openRoof: boolean;
  teamColors?: readonly [string, string];
  perimeter?: PerimeterConfig;
  crowdDensity?: CrowdDensity;
  readCrowdFrame?: () => CrowdFrame;
}) {
  const rows = useStadiumSettings()?.structure.rows ?? rowCount;
  const seats = useMemo(() => standSeats(lowQuality, rows), [lowQuality, rows]);
  return (
    <>
      <mesh position={[MIDFIELD, -0.08, CENTER]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[PITCH_LENGTH + 60, PITCH_WIDTH + 60]} />
        <meshStandardMaterial color={colors.charcoal} />
      </mesh>
      <StadiumStand lowQuality={lowQuality} colors={colors} seats={seats} teamColors={teamColors} />
      <StadiumRoof visible={!openRoof} colors={colors} />
      <StadiumCrowd colors={colors} seats={seats} teamColors={teamColors} lowQuality={lowQuality}
        density={crowdDensity} readFrame={readCrowdFrame} />
      <Perimeter colors={colors} config={perimeter} />
    </>
  );
}
