import { Copy, Download, Image as ImageIcon, X } from "lucide-react";

import { Entity, EntityResource, EntityType, EntityVersion, Relationship } from "../types";

export type EntityDetailTab = "overview" | "relationships" | "history" | "resources";

type EntityDetailCardProps = {
  activeTab: EntityDetailTab;
  canEdit: boolean;
  entity: Entity;
  entityNames: Map<string, string>;
  entityType?: EntityType;
  isLoading: boolean;
  isSubmitting: boolean;
  message: string;
  onClose: () => void;
  onDownloadResource: (resource: EntityResource) => void;
  onDuplicate: () => void;
  onEdit: () => void;
  onPreviewResource: (resourceId: string) => void;
  onRemove: () => void;
  onTabSelect: (tab: EntityDetailTab) => void;
  previewResource: EntityResource | null;
  previewResourceId: string | null;
  relationships: Relationship[];
  resources: EntityResource[];
  resourceUrls: Record<string, string>;
  versions: EntityVersion[];
};

const LOADING_COPY: Record<EntityDetailTab, string> = {
  overview: "Loading overview...",
  relationships: "Loading relationships...",
  history: "Loading version history...",
  resources: "Loading resources...",
};

function formatDate(value?: string) {
  if (!value) return "Recently";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Recently"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function EntityDetailCard({
  activeTab,
  canEdit,
  entity,
  entityNames,
  entityType,
  isLoading,
  isSubmitting,
  message,
  onClose,
  onDownloadResource,
  onDuplicate,
  onEdit,
  onPreviewResource,
  onRemove,
  onTabSelect,
  previewResource,
  previewResourceId,
  relationships,
  resources,
  resourceUrls,
  versions,
}: EntityDetailCardProps) {
  const profileResource = resources.find(resource => resource.is_profile_image) ?? null;
  const tabs: Array<[EntityDetailTab, string]> = [
    ["overview", "Overview"],
    ["relationships", "Relationships"],
    ["history", "Version History"],
    ["resources", "Resource"],
  ];

  return (
    <>
      <div className="entity-detail-heading">
        <div><span>{entityType?.name ?? "Entity"}</span><h3>{entity.name}</h3></div>
        <button type="button" onClick={onClose} aria-label="Close entity details"><X size={18}/></button>
      </div>
      <div className="entity-detail-profile">
        <div className="entity-profile-image">
          {profileResource && resourceUrls[profileResource.id]
            ? <img src={resourceUrls[profileResource.id]} alt={`${entity.name} profile`} />
            : <ImageIcon size={30}/>
          }
        </div>
        <dl>
          <div><dt>Type</dt><dd><i style={{ backgroundColor: entityType?.color }}/>{entityType?.name ?? "Unknown"}</dd></div>
          <div><dt>Status</dt><dd><span className="entity-status-pill">Live</span></dd></div>
          <div><dt>Created by</dt><dd>{entity.created_by_name || "Unknown"}</dd></div>
          <div><dt>Updated</dt><dd>{formatDate(entity.updated_at)}</dd></div>
        </dl>
      </div>
      <div className="entity-detail-tabs" role="tablist" aria-label="Entity information sections">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={activeTab === id ? "active" : ""}
            onClick={() => onTabSelect(id)}
          >
            {label}{id === "resources" && resources.length ? ` (${resources.length})` : ""}
          </button>
        ))}
      </div>
      <div className="entity-detail-content">
        {isLoading && (
          <section className="entity-detail-loading" role="status">
            <h4>{LOADING_COPY[activeTab]}</h4>
            <p>Fetching the latest entity information.</p>
          </section>
        )}
        {message && <p className="entity-detail-message" role="alert">{message}</p>}
        {!isLoading && activeTab === "overview" && (
          <section>
            <h4>Summary</h4><p>{entity.summary || "No summary has been added yet."}</p>
            {Object.keys(entity.attributes).length > 0 && (
              <dl className="entity-attribute-list">
                {Object.entries(entity.attributes).map(([key, value]) => (
                  <div key={key}>
                    <dt>{entityType?.field_schema[key]?.display_name ?? key.replace(/_/g, " ")}</dt>
                    <dd>{String(value)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        )}
        {!isLoading && activeTab === "relationships" && (
          <section className="entity-detail-list">
            <h4>Existing relationships</h4>
            {relationships.length ? relationships.map(relationship => {
              const isSource = relationship.source_entity_id === entity.id;
              const relatedEntityId = isSource ? relationship.target_entity_id : relationship.source_entity_id;
              return (
                <article key={relationship.id}>
                  <strong>{relationship.label}</strong>
                  <span>{isSource ? "to" : "from"} {entityNames.get(relatedEntityId) ?? "Unknown entity"}</span>
                  {relationship.description && <p>{relationship.description}</p>}
                </article>
              );
            }) : <p>No relationships connect to this entity yet.</p>}
          </section>
        )}
        {!isLoading && activeTab === "history" && (
          <section className="entity-detail-list">
            <h4>Version history</h4>
            {versions.length ? versions.map(version => (
              <article key={version.id}>
                <strong>Version {version.version_no} · {version.action_type}</strong>
                <span>{formatDateTime(version.saved_at)} by {version.saved_by_name}</span>
                <p>{String(version.snapshot.summary || "No summary in this version.")}</p>
              </article>
            )) : <p>No saved versions are available.</p>}
          </section>
        )}
        {!isLoading && activeTab === "resources" && (
          <section className="entity-resource-bank">
            <h4>Image resources</h4>
            {previewResource && resourceUrls[previewResource.id] && (
              <div className="entity-resource-preview">
                <img src={resourceUrls[previewResource.id]} alt={previewResource.title || previewResource.original_filename || "Entity resource"}/>
                <div>
                  <strong>{previewResource.title || previewResource.original_filename}</strong>
                  <button type="button" onClick={() => onDownloadResource(previewResource)}><Download size={15}/>Download</button>
                </div>
              </div>
            )}
            {resources.length ? (
              <div className="entity-resource-grid">
                {resources.map(resource => (
                  <div key={resource.id} className={previewResourceId === resource.id ? "active" : ""}>
                    <button type="button" onClick={() => onPreviewResource(resource.id)}>
                      {resourceUrls[resource.id]
                        ? <img src={resourceUrls[resource.id]} alt={resource.title || resource.original_filename || "Entity resource"}/>
                        : <ImageIcon size={23}/>
                      }
                      <span>{resource.title || resource.original_filename || "Image"}</span>
                    </button>
                    <button type="button" className="resource-download" onClick={() => onDownloadResource(resource)} aria-label={`Download ${resource.title || resource.original_filename || "image"}`}><Download size={14}/></button>
                  </div>
                ))}
              </div>
            ) : <p>No images have been uploaded for this entity yet. Add one while editing the entity.</p>}
          </section>
        )}
      </div>
      {canEdit && (
        <div className="entity-detail-actions">
          <button type="button" disabled={isSubmitting} onClick={onEdit}>Edit</button>
          <button type="button" disabled={isSubmitting} onClick={onDuplicate}><Copy size={15}/>Duplicate</button>
          <button type="button" className="danger" disabled={isSubmitting} onClick={onRemove}>Remove</button>
        </div>
      )}
    </>
  );
}
