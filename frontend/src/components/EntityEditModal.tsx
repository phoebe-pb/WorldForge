import { FormEvent, useEffect, useMemo, useState } from "react";
import { Save, Trash2, X } from "lucide-react";

import { Entity, EntityType } from "../types";

type EntityEditModalProps = {
  canEdit: boolean;
  entity: Entity;
  entityTypes: EntityType[];
  isSubmitting: boolean;
  onClose: () => void;
  onDelete: (entity: Entity) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>, entity: Entity) => void;
};

export function EntityEditModal({
  canEdit,
  entity,
  entityTypes,
  isSubmitting,
  onClose,
  onDelete,
  onSubmit,
}: EntityEditModalProps) {
  const [entityTypeId, setEntityTypeId] = useState(entity.entity_type_id);

  useEffect(() => {
    setEntityTypeId(entity.entity_type_id);
  }, [entity]);

  const selectedType = useMemo(
    () => entityTypes.find((type) => type.id === entityTypeId),
    [entityTypeId, entityTypes],
  );
  const isCustomType = selectedType?.type_kind === "custom";
  const attributeFields = useMemo(
    () => Object.entries(selectedType?.field_schema ?? {})
      .filter(([key]) => key !== "name" && key !== "summary")
      .sort(([, left], [, right]) => left.display_order - right.display_order),
    [selectedType],
  );

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="modal entity-edit-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="entity-edit-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-heading">
          <div>
            <h2 id="entity-edit-title">{canEdit ? "Edit entity" : "Entity details"}</h2>
            <p>Version {entity.current_version}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close entity details">
            <X size={18} />
          </button>
        </div>

        <form className="entity-edit-form" onSubmit={(event) => onSubmit(event, entity)}>
          <label>
            Entity type
            <select
              name="entity_type_id"
              value={entityTypeId}
              disabled={!canEdit || isSubmitting}
              onChange={(event) => setEntityTypeId(event.target.value)}
            >
              {entityTypes.map((type) => (
                <option key={type.id} value={type.id}>{type.name}</option>
              ))}
            </select>
          </label>
          <label>
            Name
            <input name="name" defaultValue={entity.name} disabled={!canEdit || isSubmitting} required />
          </label>
          <label>
            Summary
            <textarea name="summary" defaultValue={entity.summary} disabled={!canEdit || isSubmitting} />
          </label>
          {!isCustomType && attributeFields.length > 0 && (
            <div className="entity-edit-attribute-grid">
              {attributeFields.map(([key, field]) => (
                <label key={`${entity.id}-${entityTypeId}-${key}`}>
                  {field.display_name}
                  <input
                    name={`attribute.${key}`}
                    defaultValue={String(entity.attributes[key] ?? "")}
                    placeholder={field.options?.placeholder}
                    disabled={!canEdit || isSubmitting}
                  />
                </label>
              ))}
            </div>
          )}

          <div className="modal-actions entity-edit-actions">
            {canEdit && (
              <button
                type="button"
                className="danger-button"
                disabled={isSubmitting}
                onClick={() => onDelete(entity)}
              >
                <Trash2 size={16} /> Delete entity
              </button>
            )}
            <span className="entity-edit-action-spacer" />
            <button type="button" className="secondary-action" onClick={onClose}>Close</button>
            {canEdit && (
              <button type="submit" disabled={isSubmitting}>
                <Save size={16} /> {isSubmitting ? "Saving..." : "Save changes"}
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
