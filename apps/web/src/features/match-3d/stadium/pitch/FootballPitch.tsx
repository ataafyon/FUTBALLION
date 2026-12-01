import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { useStadiumSettings } from "../StadiumSettings";
import { stadiumQuality } from "../../quality/quality";
import { pitchAnisotropy } from "../../quality/render-quality";
import { MIDFIELD, CENTER, PITCH_LENGTH, PITCH_WIDTH } from "../../scene/geometry";
import { createGrassMaterial } from "./GrassMaterial";
import { grassTextureSize, type MowingPattern } from "./grass";
import { pitchMarkings } from "./PitchMarkings";

export function FootballPitch({ green, silver, lowQuality, ultra, pattern }: {
  green: string; silver: string; lowQuality: boolean; ultra: boolean; pattern: MowingPattern;
}) {
  const gl = useThree((state) => state.gl);
  const config = useStadiumSettings();
  const grassColor = config?.grassColor ?? green;
  const size = Math.min(config ? stadiumQuality[config.quality].textureSize : grassTextureSize(ultra), gl.capabilities.maxTextureSize);
  const anisotropy = pitchAnisotropy(gl.capabilities.getMaxAnisotropy(), lowQuality);
  const material = useMemo(() => createGrassMaterial({ green: grassColor, silver }, size, pattern, anisotropy),
    [grassColor, silver, size, pattern, anisotropy]);
  useEffect(() => () => {
    material.map?.dispose();
    material.normalMap?.dispose();
    material.dispose();
  }, [material]);

  return (
    <mesh name="FootballPitch" position={[MIDFIELD, 0, CENTER]} rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow={!lowQuality}>
      <planeGeometry args={[PITCH_LENGTH + pitchMarkings.lineWidth, PITCH_WIDTH + pitchMarkings.lineWidth]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
