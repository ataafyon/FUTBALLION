import type { CharacterActor, CharacterPlacement } from "../character/CharacterBatch";
import { benches } from "../stadium/perimeter/layout";

export const benchCharacters = benches.flatMap(({ seats }, side) =>
  [0, 2, 4, 6].map((seatIndex) => {
    const { role, at: [x, , z] } = seats[seatIndex]!;
    return {
      side,
      id: `kenar-${side}-${seatIndex}`,
      characterRole: role,
      placement: { x, y: 0, z, yaw: 0 } satisfies CharacterPlacement,
    };
  }));

export function benchActor(seat: typeof benchCharacters[number], primary: string, secondary: string): CharacterActor {
  return { id: seat.id, characterRole: seat.characterRole, role: "player", color: primary, secondary, seated: true };
}
