export type GraphPositions = Record<string, { x: number; y: number }>;
export type GraphLayoutMetadata = { mode: "auto" | "manual"; aspectRatio: number };
const metadataCache = new Map<string, GraphLayoutMetadata>();

const STORAGE_KEY_PREFIX = "worldforge.graph-layout.";
// Serves reads when localStorage is unavailable, so a layout still survives
// navigation within the session even if it cannot survive a reload.
const memoryCache = new Map<string, GraphPositions>();

function storageKey(layoutKey: string) {
  return `${STORAGE_KEY_PREFIX}${layoutKey}`;
}

function parsePositions(raw: string | null): GraphPositions {
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const positions: GraphPositions = {};
  Object.entries(parsed as Record<string, unknown>).forEach(([nodeId, value]) => {
    if (!value || typeof value !== "object") return;
    const { x, y } = value as { x?: unknown; y?: unknown };
    if (typeof x === "number" && Number.isFinite(x) && typeof y === "number" && Number.isFinite(y)) {
      positions[nodeId] = { x, y };
    }
  });
  return positions;
}

export function loadGraphPositions(layoutKey: string): GraphPositions {
  const cached = memoryCache.get(layoutKey);
  if (cached) return cached;
  let positions: GraphPositions = {};
  try {
    positions = parsePositions(window.localStorage.getItem(storageKey(layoutKey)));
  } catch {
    positions = {};
  }
  memoryCache.set(layoutKey, positions);
  return positions;
}

/**
 * Merges rather than replaces, because a scoped view (one entity's neighbours)
 * only knows about part of the world and must not drop the rest of the layout.
 */
export function loadGraphLayoutMetadata(layoutKey: string): GraphLayoutMetadata {
  const cached = metadataCache.get(layoutKey);
  if (cached) return cached;
  try {
    const data = JSON.parse(window.localStorage.getItem(`${storageKey(layoutKey)}.metadata`) || "null");
    if ((data?.mode === "auto" || data?.mode === "manual") && Number.isFinite(data.aspectRatio)) return data;
  } catch { /* Older position-only layouts are preserved as manual layouts. */ }
  return { mode: "manual", aspectRatio: 0 };
}

export function saveGraphPositions(layoutKey: string, positions: GraphPositions, metadata: GraphLayoutMetadata = { mode: "manual", aspectRatio: 0 }) {
  const merged = { ...loadGraphPositions(layoutKey), ...positions };
  memoryCache.set(layoutKey, merged);
  metadataCache.set(layoutKey, metadata);
  try {
    window.localStorage.setItem(storageKey(layoutKey), JSON.stringify(merged));
    window.localStorage.setItem(`${storageKey(layoutKey)}.metadata`, JSON.stringify(metadata));
  } catch {
    // Quota or a browser blocking site data: the memory cache still holds it.
  }
}

export function clearGraphPositions(layoutKey: string) {
  memoryCache.delete(layoutKey);
  metadataCache.delete(layoutKey);
  try {
    window.localStorage.removeItem(storageKey(layoutKey));
    window.localStorage.removeItem(`${storageKey(layoutKey)}.metadata`);
  } catch {
    // Nothing to recover from; the memory cache is already gone.
  }
}
