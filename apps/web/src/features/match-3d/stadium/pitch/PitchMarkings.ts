import { PITCH_LENGTH, PITCH_WIDTH } from "../../scene/geometry";

export const pitchMarkings = {
  halfLength: PITCH_LENGTH / 2,
  halfWidth: PITCH_WIDTH / 2,
  lineWidth: 0.12,
  circleRadius: 9.15,
  penaltyDepth: 16.5,
  penaltyHalfWidth: 40.32 / 2,
  goalAreaDepth: 5.5,
  goalAreaHalfWidth: 18.32 / 2,
  penaltySpot: 11,
  cornerRadius: 1,
  spotRadius: 0.12,
};

const constants = Object.entries(pitchMarkings)
  .map(([name, value]) => `const float ${name} = ${value.toFixed(3)};`).join("\n");

export const pitchMarkingShader = `
${constants}

float segmentDistance(vec2 p, vec2 a, vec2 b) {
  vec2 edge = b - a;
  return length(p - a - edge * clamp(dot(p - a, edge) / dot(edge, edge), 0.0, 1.0));
}

float areaDistance(vec2 p, float depth, float width) {
  return min(segmentDistance(p, vec2(depth, 0.0), vec2(depth, width)),
             segmentDistance(p, vec2(0.0, width), vec2(depth, width)));
}

float markingCoverage(vec2 p) {
  vec2 q = abs(p);
  vec2 edge = vec2(halfLength, halfWidth) - q;
  float lines = min(segmentDistance(q, vec2(halfLength, 0.0), vec2(halfLength, halfWidth)),
                    segmentDistance(q, vec2(0.0, halfWidth), vec2(halfLength, halfWidth)));
  lines = min(lines, segmentDistance(q, vec2(0.0), vec2(0.0, halfWidth)));
  lines = min(lines, abs(length(p) - circleRadius));
  vec2 end = vec2(edge.x, q.y);
  lines = min(lines, areaDistance(end, penaltyDepth, penaltyHalfWidth));
  lines = min(lines, areaDistance(end, goalAreaDepth, goalAreaHalfWidth));
  float arc = abs(length(end - vec2(penaltySpot, 0.0)) - circleRadius) - lineWidth * 0.5;
  float corner = abs(length(edge) - cornerRadius) - lineWidth * 0.5;
  float spots = min(length(p), length(end - vec2(penaltySpot, 0.0))) - spotRadius;
  float distanceToPaint = min(min(lines - lineWidth * 0.5, spots),
                              min(max(arc, penaltyDepth - end.x), max(corner, -min(edge.x, edge.y))));
  // Alt pikselde kalan çizginin katkısı, ekrandaki ayak izi büyüdükçe azalır.
  vec2 footprint = fwidth(p);
  float aa = max(fwidth(distanceToPaint), 0.5 * max(footprint.x, footprint.y));
  if (distanceToPaint > aa) return 0.0;
  float coverage = clamp(0.5 - distanceToPaint / aa, 0.0, 1.0);
  return coverage - clamp(0.5 - (distanceToPaint + lineWidth) / aa, 0.0, 1.0)
    * step(lineWidth, aa);
}
`;
