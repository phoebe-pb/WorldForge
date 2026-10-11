import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Copy, Download, GitCompare, Image as ImageIcon, RotateCcw, X } from "lucide-react";

import { BinaryApiClient, Entity, EntityResource, EntityType, EntityVersion, Relationship } from "../types";
import { InlineTextDiff } from "./InlineTextDiff";

export type EntityDetailTab = "overview" | "relationships" | "history" | "resources";

type EntityDetailCardProps = {
  activeTab: EntityDetailTab;
  binaryApi?: BinaryApiClient;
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
  onRollbackVersion: (version: EntityVersion) => void;
  onTabSelect: (tab: EntityDetailTab) => void;
  previewResource: EntityResource | null;
  previewResourceId: string | null;
  relationships: Relationship[];
  resources: EntityResource[];
  resourceUrls: Record<string, string>;
  versions: EntityVersion[];
  canRollback: false | "direct" | "proposal";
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

function VersionImage({ image, binaryApi, alt }: { image: unknown; binaryApi?: BinaryApiClient; alt: string }) {
  const path = typeof image === "string" ? image : "";
  const [preview, setPreview] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => {
    setPreview(null);
    if (!path || !binaryApi) return;
    const controller = new AbortController();
    let url: string | undefined;
    void binaryApi(path, { signal: controller.signal }).then(blob => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setPreview({ path, url });
    }).catch(() => {});
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [binaryApi, path]);
  if (image === undefined) return <p>Not recorded in this version</p>;
  if (!path) return <p>Empty</p>;
  return preview?.path === path
    ? <img src={preview.url} alt={alt} style={{ maxWidth: "100%", maxHeight: 160, objectFit: "contain" }} />
    : <ImageIcon size={30}/>;
}

export function EntityDetailCard({
  activeTab,
  binaryApi,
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
  onRollbackVersion,
  onTabSelect,
  previewResource,
  previewResourceId,
  relationships,
  resources,
  resourceUrls,
  versions,
  canRollback,
}: EntityDetailCardProps) {
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [compareVersionId, setCompareVersionId] = useState("current");
  useEffect(() => {
    setSelectedVersionId(current => current && versions.some(version => version.id === current)
      ? current
      : versions[0]?.id ?? null);
  }, [versions]);
  const selectedVersion = versions.find(version => version.id === selectedVersionId) ?? null;
  useEffect(() => {
    if (compareVersionId !== "current" && !versions.some(version => version.id === compareVersionId)) setCompareVersionId("current");
  }, [compareVersionId, versions]);
  const compareVersion = versions.find(version => version.id === compareVersionId) ?? null;
  const profileResource = resources.find(resource => resource.is_profile_image) ?? resources[0] ?? null;
  const currentImage = entity.display_image !== undefined ? entity.display_image : profileResource?.resource_url ?? null;
  useEffect(() => {
    if (selectedVersionId && compareVersionId === selectedVersionId) setCompareVersionId("current");
  }, [compareVersionId, selectedVersionId]);
  const versionChanges = useMemo(() => {
    if (!selectedVersion) return [];
    const snapshot = selectedVersion.snapshot;
    const compareSnapshot = compareVersion?.snapshot;
    const currentValues: Record<string, unknown> = compareSnapshot ? {
      name: compareSnapshot.name,
      summary: compareSnapshot.summary,
      body: compareSnapshot.body,
      entity_type_id: compareSnapshot.entity_type_id,
      ...Object.fromEntries(Object.entries((compareSnapshot.attributes as Record<string, unknown> | undefined) ?? {}).map(([key, value]) => [`attributes.${key}`, value])),
    } : {
      name: entity.name, summary: entity.summary, body: entity.body, entity_type_id: entity.entity_type_id,
      ...Object.fromEntries(Object.entries(entity.attributes).map(([key, value]) => [`attributes.${key}`, value])),
    };
    const versionValues: Record<string, unknown> = {
      name: snapshot.name,
      summary: snapshot.summary,
      body: snapshot.body,
      entity_type_id: snapshot.entity_type_id,
      ...Object.fromEntries(Object.entries((snapshot.attributes as Record<string, unknown> | undefined) ?? {}).map(([key, value]) => [`attributes.${key}`, value])),
    };
    currentValues.display_image = compareSnapshot ? compareSnapshot.display_image : currentImage;
    versionValues.display_image = snapshot.display_image;
    return [...new Set([...Object.keys(currentValues), ...Object.keys(versionValues)])]
      .filter(field => {
        if (currentValues[field] === versionValues[field]) return false;
        // An unrecorded legacy image needs a comparison row only when the other side has an image.
        if (field === "display_image" && (currentValues[field] === undefined || versionValues[field] === undefined)) {
          return Boolean(currentValues[field] || versionValues[field]);
        }
        return JSON.stringify(currentValues[field] ?? "") !== JSON.stringify(versionValues[field] ?? "");
      })
      .map(field => ({ field, current: currentValues[field], selected: versionValues[field] }));
  }, [compareVersion, currentImage, entity, selectedVersion]);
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
          {entity.display_image !== undefined
            ? entity.display_image ? <VersionImage image={entity.display_image} binaryApi={binaryApi} alt={`${entity.name} profile`} /> : <ImageIcon size={30}/>
            : profileResource && resourceUrls[profileResource.id]
            ? <img src={resourceUrls[profileResource.id]} alt={`${entity.name} profile`} />
            : <ImageIcon size={30}/>
          }
        </div>
        <dl>
          <div><dt>Type</dt><dd><i style={{ backgroundColor: entityType?.color }}/>{entityType?.name ?? "Unknown"}</dd></div>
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
        {isLoading && activeTab !== "overview" && activeTab !== "resources" && (
          <section className="entity-detail-loading" role="status">
            <h4>{LOADING_COPY[activeTab]}</h4>
            <p>Fetching the latest entity information.</p>
          </section>
        )}
        {message && <p className="entity-detail-message" role="alert">{message}</p>}
        {activeTab === "overview" && (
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
          <section className="object-history">
            <h4>Version history</h4>
            {versions.length ? <div className="object-history-layout">
              <div className="object-history-list">
                {versions.map(version => (
                  <button key={version.id} type="button" className={selectedVersion?.id === version.id ? "active" : ""} onClick={() => setSelectedVersionId(version.id)}>
                    <strong>Version {version.version_no}</strong>
                    <span>{version.action_type}{version.rollback_target_version_id ? ` · restored from an earlier version` : ""}</span>
                    <small>{formatDateTime(version.saved_at)} by {version.saved_by_name}</small>
                  </button>
                ))}
              </div>
              {selectedVersion && <div className="object-version-compare">
                <header><div><span>Compare versions</span><h5>Version {selectedVersion.version_no}</h5></div><GitCompare size={19}/></header>
                <label className="version-compare-select"><span>Compare from</span><select value={compareVersionId} onChange={event => setCompareVersionId(event.target.value)}><option value="current">Current entity</option>{versions.filter(version => version.id !== selectedVersion.id).map(version => <option key={version.id} value={version.id}>Version {version.version_no}</option>)}</select></label>
                {versionChanges.length ? <div className="object-version-diffs">
                  {versionChanges.map(change => <article key={change.field}>
                    <strong>{change.field.replace(/^attributes\./, "").replace(/_/g, " ")}</strong>
                    <div className={change.field === "display_image" ? "object-version-image" : undefined}><span>{compareVersion ? `Version ${compareVersion.version_no}` : "Current"}</span>{change.field === "display_image" ? <VersionImage image={change.current} binaryApi={binaryApi} alt={`${entity.name} comparison image`} /> : <InlineTextDiff before={change.current || "Empty"} after={change.selected || "Empty"} side="before"/>}</div>
                    <ArrowRight size={15}/>
                    <div className={change.field === "display_image" ? "object-version-image" : undefined}><span>Version {selectedVersion.version_no}</span>{change.field === "display_image" ? <VersionImage image={change.selected} binaryApi={binaryApi} alt={`${entity.name} version ${selectedVersion.version_no} image`} /> : <InlineTextDiff before={change.current || "Empty"} after={change.selected || "Empty"} side="after"/>}</div>
                  </article>)}
                </div> : <p className="object-version-match">No differences in recorded fields.</p>}
                {canRollback && selectedVersion.version_no !== entity.current_version && (
                  <button type="button" className="object-rollback-button" onClick={() => onRollbackVersion(selectedVersion)}>
                    <RotateCcw size={15}/>{canRollback === "proposal" ? "Propose rollback of this entity" : "Roll back only this entity"}
                  </button>
                )}
              </div>}
            </div> : <p>No saved versions are available.</p>}
          </section>
        )}
        {activeTab === "resources" && (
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
