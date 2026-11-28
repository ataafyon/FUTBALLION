import { describe, expect, it } from "vitest";
import { CAMPUS_VIEW_BOX, campusAnchor, campusLabel } from "./campus-anchor";

describe("kampüs balonu", () => {
  it.each([true, false])("balonu tesis etiketinin üzerine hizalar (stadyum: %s)", (stadium) => {
    const plot: [number, number, number, number] = [1, 1, 11, 8];
    const label = campusLabel(plot, stadium);
    const anchor = campusAnchor(plot, stadium);
    const [minX, minY, width, height] = CAMPUS_VIEW_BOX;
    expect(minX + width * parseFloat(anchor.left) / 100).toBeCloseTo(label.x);
    expect(minY + height * parseFloat(anchor.top) / 100).toBeCloseTo(label.y - 20);
  });
});
