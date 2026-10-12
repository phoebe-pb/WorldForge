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

  it("keeps a fully coincident layout finite without mutating its input", () => {
    const coincident = Object.freeze({
      a: Object.freeze({ x: 25, y: -10 }), b: Object.freeze({ x: 25, y: -10 }),
    });
    expect(adaptPositions(coincident, 800, 600)).toEqual(coincident);
  });

  it.each([[1400, 450], [400, 800]])("separates overlapping nodes on a %s by %s viewport", (width, height) => {
    const clustered = { a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, c: { x: 100, y: 100 } };
    const points = Object.values(adaptPositions(clustered, width, height));
    for (let i = 0; i < points.length; i++) {
      expect(Number.isFinite(points[i].x + points[i].y)).toBe(true);
      for (let j = i + 1; j < points.length; j++) {
        expect(Math.abs(points[i].x - points[j].x) >= 131.99 || Math.abs(points[i].y - points[j].y) >= 99.99).toBe(true);
      }
    }
    expect(clustered.a).toEqual({ x: 0, y: 0 });
  });

  it("is deterministic and independent of the old graph's coordinate origin", () => {
    const frozen = Object.freeze(Object.fromEntries(Object.entries(positions).map(([id, p]) => [id, Object.freeze({ ...p })])));
    const shifted = Object.fromEntries(Object.entries(frozen).map(([id, p]) => [id, { x: p.x + 500, y: p.y - 200 }]));
    const first = adaptPositions(frozen, 1000, 600);
    expect(adaptPositions(frozen, 1000, 600)).toEqual(first);
    const translated = adaptPositions(shifted, 1000, 600);
    for (const id of Object.keys(first)) {
      expect(translated[id].x).toBeCloseTo(first[id].x);
      expect(translated[id].y).toBeCloseTo(first[id].y);
    }
  });
});
