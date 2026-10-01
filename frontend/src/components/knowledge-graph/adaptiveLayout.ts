import { GraphPositions } from "./graphLayoutStore";

/** Orient the topology towards the viewport, then redistribute node centres.
 * Only positions change: node circles and text are never stretched. */
export function adaptPositions(positions: GraphPositions, width: number, height: number): GraphPositions {
  const entries = Object.entries(positions);
  if (entries.length < 2 || width <= 0 || height <= 0) return positions;
  const availableWidth = Math.max(120, width - 160);
  const availableHeight = Math.max(100, height - 140);
  const targetRatio = availableWidth / availableHeight;
  const centre = entries.reduce((sum, [, p]) => ({ x: sum.x + p.x / entries.length, y: sum.y + p.y / entries.length }), { x: 0, y: 0 });
  let best: GraphPositions = positions;
  let bestScore = Infinity;
  // A rotation preserves the connection structure and avoids needlessly
  // stretching a tall group when it already fits well on its side.
  for (let degrees = 0; degrees < 180; degrees += 15) {
    const angle = degrees * Math.PI / 180;
    const rotated = entries.map(([id, p]) => [id, {
      x: (p.x - centre.x) * Math.cos(angle) - (p.y - centre.y) * Math.sin(angle),
      y: (p.x - centre.x) * Math.sin(angle) + (p.y - centre.y) * Math.cos(angle),
    }] as const);
    const xs = rotated.map(([, p]) => p.x);
    const ys = rotated.map(([, p]) => p.y);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    const score = Math.abs(Math.log((Math.max(spanX, 1) / Math.max(spanY, 1)) / targetRatio));
    if (score < bestScore) {
      bestScore = score;
      best = Object.fromEntries(rotated);
    }
  }
  const points = Object.entries(best);
  const xs = points.map(([, p]) => p.x);
  const ys = points.map(([, p]) => p.y);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  if (spanX < 1 && spanY < 1) return positions;
  const scaled: [string, { x: number; y: number }][] = points.map(([id, p]) => [id, {
    x: p.x * (spanX > 1 ? availableWidth / spanX : 1),
    y: p.y * (spanY > 1 ? availableHeight / spanY : 1),
  }]);
  // Resolve crowded pairs locally. Enlarging the whole graph because of one
  // close pair would shrink every label when fitted to the viewport.
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    for (let i = 0; i < scaled.length; i++) {
      for (let j = i + 1; j < scaled.length; j++) {
        const a = scaled[i][1];
        const b = scaled[j][1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const overlapX = 132 - Math.abs(dx);
        const overlapY = 100 - Math.abs(dy);
        if (overlapX <= 0 || overlapY <= 0) continue;
        if (overlapX / targetRatio < overlapY) {
          const shift = (overlapX + 0.1) / 2 * (dx < 0 ? -1 : 1);
          a.x -= shift;
          b.x += shift;
        } else {
          const shift = (overlapY + 0.1) / 2 * (dy < 0 ? -1 : 1);
          a.y -= shift;
          b.y += shift;
        }
        moved = true;
      }
    }
    if (!moved) break;
  }
  return Object.fromEntries(scaled);
}
