import type { EntityProposal } from "../types";
import type { ImageRatio } from "./imageApi";
import { ImagePreview } from "./ImageAssistantPanel";

export function imageProposalTargetKey(proposal: EntityProposal) {
  // Both world covers and entity display images compete for a single slot.
  return proposal.proposed_snapshot.target_kind === "world_cover"
    ? `image:world:${proposal.world_id}` : `image:entity:${proposal.entity_id}`;
}

export function ImageProposalResolution({ proposal, token, selected, onSelect, onSave, busy }: {
  proposal: EntityProposal; token: string; selected: unknown;
  onSelect: (value: unknown) => void; onSave: () => void; busy: boolean;
}) {
  if (proposal.status === "resolved") {
    return <p>{proposal.resolved_snapshot?.image === proposal.proposed_snapshot.image
      ? "The proposal image will be applied after approval. Current written settings will be kept."
      : "The current image and gallery will be kept after approval."}</p>;
  }
  if (proposal.status !== "conflict" || !proposal.current_snapshot) return null;
  const current = proposal.current_snapshot;
  const cover = proposal.proposed_snapshot.target_kind === "world_cover";
  const before = (proposal.base_snapshot.records ?? {}) as Record<string, Record<string, unknown> | null>;
  const after = (current.records ?? {}) as typeof before;
  const changed = Object.keys(before).filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
  return <section className="proposal-resolution-panel proposal-merge-workspace ai-image-resolution">
    <div className="proposal-merge-heading"><div><span>Three-way merge</span><h4>Resolve image conflict</h4>
      <p>Choose which image to keep, then save the resolution and approve.</p></div></div>
    <div className="proposal-merge-base"><strong>Base</strong>
      <p>{cover ? `World cover when generated: ${proposal.base_snapshot.cover ?? "No cover"}` : "Replace the entity display image and keep the image in resources."}</p>
      {!!changed.length && <details><summary>Changed source settings ({changed.length})</summary>
        {changed.map(key => <article key={key}><h5>{String(before[key]?.name ?? key)}</h5>
          <strong>Settings used to generate this image</strong><pre>{JSON.stringify(before[key], null, 2)}</pre>
          <strong>Current settings</strong><pre>{JSON.stringify(after[key] ?? "Deleted", null, 2)}</pre>
        </article>)}
      </details>}
    </div>
    <div className="ai-image-resolution-options">
      <div className={`proposal-merge-side current${selected === current.image ? " selected" : ""}`}>
        <h5>Current world</h5>
        {(cover ? current.cover_url : current.profile_url) ? <ImagePreview token={token} draft={{
          id: `current-${proposal.id}`, target_name: cover ? "Current world cover" : "Current entity image", aspect_ratio: cover ? "16:9" : "1:1",
          image_url: String(cover ? current.cover_url : current.profile_url),
        }} /> : <p>{cover ? "No current world cover." : "No current entity display image."}</p>}
        <button type="button" disabled={busy} aria-pressed={selected === current.image} onClick={() => onSelect(current.image)}>Use current</button>
      </div>
      <div className={`proposal-merge-side proposed${selected === proposal.proposed_snapshot.image ? " selected" : ""}`}>
        <h5>This proposal</h5>
        <ImagePreview token={token} draft={{ id: proposal.id, target_name: proposal.target_name ?? proposal.entity_name,
          aspect_ratio: proposal.proposed_snapshot.aspect_ratio as ImageRatio,
          image_url: String(proposal.proposed_snapshot.image_url),
        }} />
        <p>{cover ? "Replace the current cover with this image." : "Use this as the entity display image and save it to resources."} Current written settings will be kept.</p>
        <button type="button" disabled={busy || current.target_available === false} aria-pressed={selected === proposal.proposed_snapshot.image} onClick={() => onSelect(proposal.proposed_snapshot.image)}>Use proposal</button>
      </div>
    </div>
    <button type="button" className="world-primary-button proposal-save-resolution" disabled={busy || ![current.image, proposal.proposed_snapshot.image].includes(selected)} onClick={onSave}>Save resolution</button>
  </section>;
}
