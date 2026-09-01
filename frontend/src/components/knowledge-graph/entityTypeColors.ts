const SYSTEM_ENTITY_TYPE_COLORS: Record<string, string> = {
  character: "#7C3AED",
  location: "#2E8B57",
  faction: "#D97706",
  organisation: "#DC2626",
  organization: "#DC2626",
  spell: "#0891B2",
};

const FALLBACK_ENTITY_TYPE_COLOR = "#64748B";

export function getEntityTypeColor(entityTypeName: string, configuredColor?: string | null) {
  if (configuredColor) return configuredColor;
  return SYSTEM_ENTITY_TYPE_COLORS[entityTypeName.trim().toLowerCase()] ?? FALLBACK_ENTITY_TYPE_COLOR;
}
