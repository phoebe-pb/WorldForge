import { FormEvent } from "react";
import { X } from "lucide-react";

import { Entity, EntityType } from "../types";

type EntityEditModalProps = {
  entity: Entity;
  entityTypes: EntityType[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function EntityEditModal({
  entity,
  entityTypes,
  isSubmitting,
  onClose,
  onSubmit,
}: EntityEditModalProps) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="edit-entity-title">
        <div className="modal-heading">
          <div>
            <span className="role-pill">v{entity.current_version}</span>
            <h2 id="edit-entity-title">Edit entity</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Close edit dialog" title="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form className="modal-form" onSubmit={onSubmit}>
          <select name="entity_type_id" defaultValue={entity.entity_type_id} required>
            {entityTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
          </select>
          <input name="name" defaultValue={entity.name} placeholder="Entity name" required />
          <input name="summary" defaultValue={entity.summary} placeholder="Short summary" />
          <textarea name="body" defaultValue={entity.body} placeholder="Lore, notes, history, constraints" />
          <div className="modal-actions">
            <button type="button" className="secondary-action" onClick={onClose}>Cancel</button>
            <button type="submit" disabled={isSubmitting}>Save changes</button>
          </div>
        </form>
      </section>
    </div>
  );
}
