// Vintage seven-colour spectrum: warm reds/golds through greens, blues and plums.
// Hues are spaced far apart so adjacent entity types never read as "the same colour".
// Keep the four predefined hues in sync with the backend
// (backend/app/models.py DEFAULT_ENTITY_TYPE_TEMPLATES). This map is only a
// fallback for when the API sends no colour.
const SYSTEM_ENTITY_TYPE_COLORS: Record<string, string> = {
  character: "#B5432E", // brick red
  location: "#4C8C5A", // avocado green
  faction: "#D98E3C", // amber ochre
  organisation: "#3D7EA6", // denim blue
  organization: "#3D7EA6",
  item: "#8E5BA0", // plum purple
  event: "#2C8C8C", // retro teal
  spell: "#9C4F6C", // mauve wine
};

export const CUSTOM_COLOR_PALETTE = [
  "#B5432E", // brick red
  "#4C8C5A", // avocado green
  "#E0A63B", // goldenrod
  "#3D7EA6", // denim blue
  "#8E5BA0", // plum purple
  "#7C6248", // coffee brown
  "#2C8C8C", // retro teal
  "#C97B3C", // burnt orange
  "#6B8E23", // olive
  "#9C4F6C", // mauve wine
];

const FALLBACK_ENTITY_TYPE_COLOR = "#64748B";

function stableCustomColor(typeName: string) {
  const safeName = typeName.trim().toLowerCase();
  if (!safeName) return FALLBACK_ENTITY_TYPE_COLOR;

  let hash = 0;
  for (let index = 0; index < safeName.length; index += 1) {
    hash = safeName.charCodeAt(index) + ((hash << 5) - hash);
  }
  const paletteIndex = Math.abs(hash) % CUSTOM_COLOR_PALETTE.length;
  return CUSTOM_COLOR_PALETTE[paletteIndex];
}

export function getEntityTypeColor(entityTypeName: string, configuredColor?: string | null) {
  if (configuredColor) return configuredColor;

  const normalizedName = entityTypeName.trim().toLowerCase();
  if (SYSTEM_ENTITY_TYPE_COLORS[normalizedName]) {
    return SYSTEM_ENTITY_TYPE_COLORS[normalizedName];
  }

  return stableCustomColor(entityTypeName);
}
