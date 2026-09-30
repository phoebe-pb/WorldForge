import { describe, expect, it } from "vitest";
import { adaptPositions } from "../../src/components/knowledge-graph/adaptiveLayout";

const positions = {
  a: { x: 0, y: 0 }, b: { x: 40, y: 150 }, c: { x: -100, y: 300 },
  d: { x: 20, y: 450 }, isolated: { x: 30, y: 650 },
};
function ratio(data) {
  const points = Object.values(data);
  return (Math.max(...points.map(p => p.x)) - Math.min(...points.map(p => p.x)))
    / (Math.max(...points.map(p => p.y)) - Math.min(...points.map(p => p.y)));
}

describe("adaptive graph layout", () => {
  it("distributes a tall graph horizontally on a wide canvas and vertically on a narrow one", () => {
    const wide = adaptPositions(positions, 1400, 450);
    const narrow = adaptPositions(positions, 400, 800);
    expect(ratio(wide)).toBeGreaterThan(3);
    expect(ratio(narrow)).toBeLessThan(0.5);
    expect(Object.keys(wide)).toEqual(Object.keys(positions));
    expect(positions.a).toEqual({ x: 0, y: 0 });
  });

  it("keeps label-sized separation and produces finite positions", () => {
    const points = Object.values(adaptPositions(positions, 600, 400));
    for (let i = 0; i < points.length; i++) {
      expect(Number.isFinite(points[i].x + points[i].y)).toBe(true);
      for (let j = i + 1; j < points.length; j++) {
        expect(Math.abs(points[i].x - points[j].x) >= 131.99 || Math.abs(points[i].y - points[j].y) >= 99.99).toBe(true);
      }
    }
  });

  it("handles empty, single-node, collinear, and hidden canvases", () => {
    expect(adaptPositions({}, 1000, 600)).toEqual({});
    expect(adaptPositions({ a: positions.a }, 1000, 600)).toEqual({ a: positions.a });
    expect(adaptPositions(positions, 0, 0)).toEqual(positions);
    const line = adaptPositions({ a: { x: 0, y: 0 }, b: { x: 0, y: 100 } }, 1400, 450);
    expect(ratio(line)).toBeGreaterThan(3);
  });
});
