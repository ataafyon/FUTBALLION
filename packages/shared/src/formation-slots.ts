import type { Role } from "./role";
import type { Formation } from "./tactic";
import type { Zone } from "./zone";

type FormationSlot = { role: Role; zone: Zone };

function slot(role: Role, band: Zone["band"], lane: Zone["lane"]): FormationSlot {
  return { role, zone: { band, lane } };
}

const keeper = () => slot("GK", 0, 2);
const backThree = () => [slot("CB", 1, 1), slot("CB", 1, 2), slot("CB", 1, 3)];
const backFour = () => [slot("LB", 1, 0), slot("CB", 1, 1), slot("CB", 1, 3), slot("RB", 1, 4)];
const backFive = () => [slot("LWB", 2, 0), ...backThree(), slot("RWB", 2, 4)];
const midfieldFour = () => [slot("LM", 3, 0), slot("CM", 3, 1), slot("CM", 3, 3), slot("RM", 3, 4)];
const midfieldThree = () => [slot("CM", 3, 1), slot("DM", 2, 2), slot("CM", 3, 3)];
const frontTwo = () => [slot("ST", 5, 1), slot("ST", 5, 3)];
const frontThree = () => [slot("LW", 4, 0), slot("ST", 5, 2), slot("RW", 4, 4)];

export const FORMATION_SLOTS: Record<Formation, readonly FormationSlot[]> = {
  "4-4-2": [keeper(), ...backFour(), ...midfieldFour(), ...frontTwo()],
  "4-3-3": [keeper(), ...backFour(), ...midfieldThree(), ...frontThree()],
  "4-2-3-1": [
    keeper(), ...backFour(), slot("DM", 2, 1), slot("DM", 2, 3),
    slot("LM", 4, 0), slot("AM", 4, 2), slot("RM", 4, 4), slot("ST", 5, 2),
  ],
  "3-5-2": [
    keeper(), ...backThree(), slot("LM", 3, 0), ...midfieldThree(), slot("RM", 3, 4),
    ...frontTwo(),
  ],
  "5-3-2": [keeper(), ...backFive(), ...midfieldThree(), ...frontTwo()],
  "4-5-1": [
    keeper(), ...backFour(), slot("LM", 3, 0), ...midfieldThree(), slot("RM", 3, 4),
    slot("ST", 5, 2),
  ],
  "3-4-3": [keeper(), ...backThree(), ...midfieldFour(), ...frontThree()],
  "4-1-4-1": [keeper(), ...backFour(), slot("DM", 2, 2), ...midfieldFour(), slot("ST", 5, 2)],
  "4-1-2-1-2": [
    keeper(), ...backFour(), slot("DM", 2, 2), slot("CM", 3, 1), slot("CM", 3, 3),
    slot("AM", 4, 2), ...frontTwo(),
  ],
  "5-4-1": [keeper(), ...backFive(), ...midfieldFour(), slot("ST", 5, 2)],
  "3-4-2-1": [
    keeper(), ...backThree(), ...midfieldFour(), slot("AM", 4, 1), slot("AM", 4, 3),
    slot("ST", 5, 2),
  ],
};
