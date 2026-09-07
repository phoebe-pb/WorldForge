import { GraphEdge } from "../../types";

function normalizedRelationshipLabel(label: string) {
  return label.trim().replace(/\s+/g, " ").toLowerCase();
}

function edgePairKey(edge: Pick<GraphEdge, "source_entity_id" | "target_entity_id">) {
  return [edge.source_entity_id, edge.target_entity_id].sort().join("::");
}

export function findReciprocalEdge(edge: GraphEdge, edges: GraphEdge[]) {
  const normalizedLabel = normalizedRelationshipLabel(edge.label);
  return edges.find((candidate) =>
    candidate.id !== edge.id
    && candidate.source_entity_id === edge.target_entity_id
    && candidate.target_entity_id === edge.source_entity_id
    && normalizedRelationshipLabel(candidate.label) === normalizedLabel
  ) ?? null;
}

export function getEdgeVisualCurve(edge: GraphEdge, edges: GraphEdge[]) {
  const pairEdges = edges.filter((candidate) => edgePairKey(candidate) === edgePairKey(edge));

  if (pairEdges.length <= 1) {
    return {
      controlPointDistance: 0,
      isParallel: false,
      isReciprocal: false,
      labelOffset: 0,
    };
  }

  const pairIndex = pairEdges.findIndex((candidate) => candidate.id === edge.id);
  const canonicalDistance = (pairIndex - (pairEdges.length - 1) / 2) * 52;
  const followsCanonicalDirection = edge.source_entity_id.localeCompare(edge.target_entity_id) <= 0;
  const controlPointDistance = canonicalDistance * (followsCanonicalDirection ? 1 : -1);

  return {
    controlPointDistance,
    isParallel: true,
    isReciprocal: Boolean(findReciprocalEdge(edge, pairEdges)),
    labelOffset: canonicalDistance < 0 ? -9 : canonicalDistance > 0 ? 9 : 0,
  };
}
