import { ApiClient, EntityProposal, ProposalStatus } from "../types";

export function listWorldProposals(api: ApiClient, worldId: string) {
  return api<EntityProposal[]>(`/worlds/${worldId}/proposals`);
}

export function submitEntityProposal(api: ApiClient, payload: {
  world_id: string;
  entity_id?: string | null;
  copy_source_entity_id?: string;
  entity_type_id: string;
  name: string;
  summary: string;
  body: string;
  attributes: Record<string, unknown>;
  action_type?: "create" | "update" | "delete" | "rollback";
  rollback_target_version_id?: string;
}) {
  return api<EntityProposal>("/proposals/entities", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function reviewEntityProposal(api: ApiClient, proposalId: string, decision: Extract<ProposalStatus, "approved" | "rejected">) {
  return api<EntityProposal>(`/proposals/entities/${proposalId}/review`, {
    method: "POST",
    body: JSON.stringify({ decision }),
  });
}

export function submitRelationshipProposal(api: ApiClient, payload: {
  world_id: string;
  relationship_id?: string | null;
  source_entity_id: string;
  target_entity_id: string;
  label: string;
  description?: string;
  action_type: "create" | "update" | "delete" | "rollback";
}) {
  return api<EntityProposal>("/proposals/relationships", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateEntityProposal(api: ApiClient, proposalId: string, payload: {
  world_id: string;
  entity_id?: string | null;
  entity_type_id: string;
  name: string;
  summary: string;
  body: string;
  attributes: Record<string, unknown>;
  action_type?: "create" | "update" | "delete" | "rollback";
}) {
  return api<EntityProposal>(`/proposals/entities/${proposalId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function updateRelationshipProposal(api: ApiClient, proposalId: string, payload: {
  world_id: string;
  relationship_id?: string | null;
  source_entity_id: string;
  target_entity_id: string;
  label: string;
  description?: string;
  action_type: "create" | "update" | "delete" | "rollback";
}) {
  return api<EntityProposal>(`/proposals/relationships/${proposalId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function reviewProposal(api: ApiClient, proposal: EntityProposal, decision: Extract<ProposalStatus, "approved" | "rejected">) {
  if (proposal.target_type === "image") {
    return api<EntityProposal>(`/assistant/images/drafts/${proposal.id}/review`, {
      method: "POST", body: JSON.stringify({ decision }),
    });
  }
  const target = proposal.target_type === "relationship" ? "relationships" : "entities";
  return api<EntityProposal>(`/proposals/${target}/${proposal.id}/review`, {
    method: "POST",
    body: JSON.stringify({ decision }),
  });
}

export function resolveProposal(api: ApiClient, proposal: EntityProposal, resolvedSnapshot: Record<string, unknown>) {
  if (proposal.target_type === "image") {
    return api<EntityProposal>(`/assistant/images/drafts/${proposal.id}/resolve`, {
      method: "POST", body: JSON.stringify({ resolved_snapshot: {
        image: resolvedSnapshot.image, resolution_base_image: proposal.current_snapshot?.image,
      } }),
    });
  }
  const target = proposal.target_type === "relationship" ? "relationships" : "entities";
  return api<EntityProposal>(`/proposals/${target}/${proposal.id}/resolve`, {
    method: "POST",
    body: JSON.stringify({ resolved_snapshot: resolvedSnapshot }),
  });
}
