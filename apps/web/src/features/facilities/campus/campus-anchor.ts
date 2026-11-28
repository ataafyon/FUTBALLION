import { project } from "./iso";

export const CAMPUS_VIEW_BOX = [-410, -70, 890, 560] as const;

export function campusLabel([x, y, width, depth]: [number, number, number, number], stadium: boolean) {
  return project(x + width / 2, y + depth / 2, stadium ? 4.6 : 3.6);
}

export function campusAnchor(plot: [number, number, number, number], stadium: boolean) {
  const label = campusLabel(plot, stadium);
  const [minX, minY, width, height] = CAMPUS_VIEW_BOX;
  return {
    left: `${((label.x - minX) / width) * 100}%`,
    top: `${((label.y - 20 - minY) / height) * 100}%`,
  };
}
