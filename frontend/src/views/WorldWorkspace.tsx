import { WorkspaceToast } from "../components/WorkspaceToast";
import { DragEvent, FormEvent, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Bot, GitBranch, GitPullRequest, Globe2, List, Lock, MessageCircle, Network, Plus, RotateCcw, Search, Settings, Trash2, Upload, Users, X } from "lucide-react";
import { listWorldProposals, resolveProposal, reviewProposal, submitEntityProposal, submitRelationshipProposal, updateEntityProposal, updateRelationshipProposal } from "../api/proposals";
import { createRelationship, deleteRelationship, getWorldGraph, invalidateWorldGraphCache, listEntityRelationships, listWorldRelationships, updateRelationship } from "../api/relationships";
import { listWorldVersions } from "../api/worldVersions";
import { listDeletedEntities, listDeletedRelationships, listEntityVersions, listRelationshipVersions, rollbackEntityVersion, rollbackRelationshipVersion } from "../api/objectVersions";
import { AppTopBar } from "../components/AppTopBar";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ImageCropModal } from "../components/ImageCropModal";
import { EntityDetailCard, EntityDetailTab } from "../components/EntityDetailCard";
import { InlineTextDiff } from "../components/InlineTextDiff";
import { ForumPanel } from "../components/ForumPanel";
import { WorldCoverSettings } from "../components/WorldCoverSettings";
import { WorldAssistantPanel } from "../ai-assistant/WorldAssistantPanel";
import { ImagePreview } from "../ai-assistant/ImageAssistantPanel";
import type { ImageRatio } from "../ai-assistant/imageApi";
import { RelationshipThumbnail } from "../components/knowledge-graph/RelationshipThumbnail";
import { PREDEFINED_RELATIONSHIP_LABELS, RelationshipLabelField } from "../components/RelationshipLabelField";
import { CUSTOM_COLOR_PALETTE, getEntityTypeColor } from "../components/knowledge-graph/entityTypeColors";
import { findReciprocalEdge } from "../components/knowledge-graph/relationshipVisuals";
import { ApiClient, BinaryApiClient, Entity, EntityProposal, EntityResource, EntityType, EntityVersion, GraphEdge, GraphNode, ProposalStatus, Relationship, RelationshipVersion, View, World, WorldGraph, WorldVersion, WorldVersionChange } from "../types";
import { formatVisibility, isCollaborationEnabled, isWorldPublic } from "../utils/format";

const KnowledgeGraphPanel = lazy(() =>
  import("../components/knowledge-graph").then(module => ({ default: module.KnowledgeGraphPanel })),
);

type Props = {
  api: ApiClient;
  token: string;
  binaryApi: BinaryApiClient;
  world: World;
  entities: Entity[];
  entityTypes: EntityType[];
  entityResourceRevision: number;
  isLoading: boolean;
  isSubmitting: boolean;
  onRefresh: () => void;
  onCreateEntity: (event: FormEvent<HTMLFormElement>, image?: File | null) => Promise<Entity | null>;
  onUpdateEntity: (event: FormEvent<HTMLFormElement>, entity: Entity, image?: File | null) => Promise<Entity | null>;
  onCreateEntityType: (payload: { name: string; color: string }) => Promise<EntityType | null>;
  onDeleteEntity: (entity: Entity) => Promise<boolean>;
  onDuplicateEntity: (entity: Entity) => Promise<Entity | null>;
  onDeleteWorld: (world: World) => void;
  onBackToWorlds: () => void;
  backLabel?: string;
  initialTab?: WorldTab;
  initialProposalId?: string;
  onOpenFullGraph: (canEdit: boolean) => void;
  unreadNotificationCount: number;
  onSetActiveView: (view: View) => void;
  onOpenAccessSettings: (world: World) => void;
  onWorldUpdated: (world: World) => void;
  isGuest?: boolean;
  onRequireRegistration?: (action: string) => void;
};

type WorldTab = "overview" | "entities" | "relationships" | "assistant" | "forum" | "requests" | "versions" | "settings";
type WorkspaceMode = "viewer" | "editor" | "owner";
type EntityPanelMode = "closed" | "detail" | "create" | "edit" | "new-type";
type ProposalFilter = "pending" | "approved" | "rejected" | "all";

function defaultWorkspaceMode(role?: World["role"]): WorkspaceMode {
  if (role === "owner" || role === "co_owner") return "owner";
  if (role === "editor") return "editor";
  return "viewer";
}

export function WorldWorkspace({ api, token, binaryApi, world, entities, entityTypes, entityResourceRevision, isLoading, isSubmitting, onRefresh, onCreateEntity, onUpdateEntity, onCreateEntityType, onDeleteEntity, onDuplicateEntity, onDeleteWorld, onBackToWorlds, backLabel = "Back to World Board", initialTab, initialProposalId, onOpenFullGraph, onOpenAccessSettings, onWorldUpdated, unreadNotificationCount, onSetActiveView, isGuest = false, onRequireRegistration }: Props) {
  const [activeTab, setActiveTab] = useState<WorldTab>("overview");
  const [entitySearch, setEntitySearch] = useState("");
  const [entityTypeFilter, setEntityTypeFilter] = useState("");
  const [entitySort, setEntitySort] = useState("updated");
  const mode = defaultWorkspaceMode(world.role);
  const [overviewMode, setOverviewMode] = useState<"graph" | "list">("graph");
  const [entityPanelMode, setEntityPanelMode] = useState<EntityPanelMode>("closed");
  const [entityDetailTab, setEntityDetailTab] = useState<EntityDetailTab>("overview");
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [selectedEntityTypeId, setSelectedEntityTypeId] = useState("");
  const [entityDetailRelationships, setEntityDetailRelationships] = useState<Relationship[]>([]);
  const [entityVersions, setEntityVersions] = useState<EntityVersion[]>([]);
  const [entityRollbackTarget, setEntityRollbackTarget] = useState<EntityVersion | null>(null);
  const [entityResources, setEntityResources] = useState<EntityResource[]>([]);
  const [resourceUrls, setResourceUrls] = useState<Record<string, string>>({});
  const resourceUrlsRef = useRef<Record<string, string>>({});
  const resourceUrlCacheRef = useRef<Record<string, string>>({});
  const entityDetailRequestRef = useRef(0);
  const entitySubmitInFlightRef = useRef(false);
  const [entityDetailLoading, setEntityDetailLoading] = useState(false);
  const [entityDetailMessage, setEntityDetailMessage] = useState("");
  const [previewResourceId, setPreviewResourceId] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [entityCropSource, setEntityCropSource] = useState<Blob | string | null>(null);
  const [entityCropName, setEntityCropName] = useState("profile.jpg");
  const [imageDragActive, setImageDragActive] = useState(false);
  const [customTypeColor, setCustomTypeColor] = useState(CUSTOM_COLOR_PALETTE[4]);
  const [customTypeMessage, setCustomTypeMessage] = useState("");
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const relationshipsWorldIdRef = useRef<string | null>(null);
  const relationshipLoadPromiseRef = useRef<Promise<void> | null>(null);
  const [relationshipSearch, setRelationshipSearch] = useState("");
  const [relationshipLabelFilter, setRelationshipLabelFilter] = useState("");
  const [relationshipSort, setRelationshipSort] = useState("updated");
  const [selectedRelationship, setSelectedRelationship] = useState<Relationship | null>(null);
  const [showRelationshipForm, setShowRelationshipForm] = useState(false);
  const [editingRelationship, setEditingRelationship] = useState<Relationship | null>(null);
  const [pendingRemoveRelationship, setPendingRemoveRelationship] = useState<Relationship | null>(null);
  const [relationshipMessage, setRelationshipMessage] = useState("");
  const [proposalToast, setProposalToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    if (!proposalToast) return;
    const timeout = window.setTimeout(() => setProposalToast(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [proposalToast]);

  useEffect(() => setProposalToast(null), [world.id]);
  const [isRelationshipLoading, setIsRelationshipLoading] = useState(false);
  const [relationshipDetailTab, setRelationshipDetailTab] = useState<"overview" | "history">("overview");
  const [relationshipVersions, setRelationshipVersions] = useState<RelationshipVersion[]>([]);
  const [selectedRelationshipVersionId, setSelectedRelationshipVersionId] = useState<string | null>(null);
  const [relationshipCompareVersionId, setRelationshipCompareVersionId] = useState("current");
  const [relationshipRollbackTarget, setRelationshipRollbackTarget] = useState<RelationshipVersion | null>(null);
  const [selectedGraphNode, setSelectedGraphNode] = useState<GraphNode | null>(null);
  const [selectedGraphEdge, setSelectedGraphEdge] = useState<GraphEdge | null>(null);
  const [worldGraph, setWorldGraph] = useState<WorldGraph | null>(null);
  const localGraphEdgesRef = useRef<Map<string, GraphEdge>>(new Map());
  const entitiesRef = useRef(entities);
  const entityTypesRef = useRef(entityTypes);
  entitiesRef.current = entities;
  entityTypesRef.current = entityTypes;
  const [proposals, setProposals] = useState<EntityProposal[]>([]);
  const [selectedProposalId, setSelectedProposalId] = useState<string | null>(null);
  const [editingProposalId, setEditingProposalId] = useState<string | null>(null);
  const [proposalFilter, setProposalFilter] = useState<ProposalFilter>("pending");
  const [proposalMessage, setProposalMessage] = useState("");
  const [isProposalLoading, setIsProposalLoading] = useState(false);
  const [resolutionValues, setResolutionValues] = useState<Record<string, unknown>>({});
  const [resolvingProposalId, setResolvingProposalId] = useState<string | null>(null);
  const [worldVersions, setWorldVersions] = useState<WorldVersion[]>([]);
  const [selectedWorldVersionId, setSelectedWorldVersionId] = useState<string | null>(null);
  const [isWorldVersionLoading, setIsWorldVersionLoading] = useState(false);
  const [worldVersionMessage, setWorldVersionMessage] = useState("");
  const [deletedEntities, setDeletedEntities] = useState<Entity[]>([]);
  const [deletedRelationships, setDeletedRelationships] = useState<Relationship[]>([]);
  const [worldDescription, setWorldDescription] = useState(world.description);
  const [worldName, setWorldName] = useState(world.name);
  const [isSavingWorldName, setIsSavingWorldName] = useState(false);
  const [worldNameMessage, setWorldNameMessage] = useState("");
  const [isSavingWorldDescription, setIsSavingWorldDescription] = useState(false);
  const [worldSettingsMessage, setWorldSettingsMessage] = useState("");

  useEffect(() => setWorldDescription(world.description), [world.id, world.description]);
  useEffect(() => setWorldName(world.name), [world.id, world.name]);
  useEffect(() => setWorldNameMessage(""), [world.id]);

  async function saveWorldName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = worldName.trim();
    if (world.role !== "owner" || isSavingWorldName || !name || name === world.name) return;
    setIsSavingWorldName(true);
    setWorldNameMessage("");
    try {
      const updated = await api<World>(`/worlds/${world.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name }),
      });
      onWorldUpdated(updated);
      setWorldName(updated.name);
      setWorldNameMessage("World name updated.");
    } catch (error) {
      setWorldNameMessage(error instanceof Error ? error.message : "Could not update the world name.");
    } finally {
      setIsSavingWorldName(false);
    }
  }

  async function saveWorldDescription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (world.role !== "owner") return;
    setIsSavingWorldDescription(true);
    setWorldSettingsMessage("");
    try {
      const updated = await api<World>(`/worlds/${world.id}`, {
        method: "PATCH",
        body: JSON.stringify({ description: worldDescription }),
      });
      onWorldUpdated(updated);
      setWorldSettingsMessage("World description updated.");
    } catch (error) {
      setWorldSettingsMessage(error instanceof Error ? error.message : "Could not update the world description.");
    } finally {
      setIsSavingWorldDescription(false);
    }
  }

  const filteredEntities = useMemo(() => {
    const q = entitySearch.trim().toLowerCase();
    return entities.filter(entity => entity.name.toLowerCase().includes(q)
      && (!entityTypeFilter || entity.entity_type_id === entityTypeFilter)).sort((a, b) => {
      const byName = a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true });
      if (entitySort === "name-asc") return byName;
      if (entitySort === "name-desc") return -byName;
      return (Date.parse(b.updated_at) || 0) - (Date.parse(a.updated_at) || 0) || byName;
    });
  }, [entities, entitySearch, entityTypeFilter, entitySort]);

  useEffect(() => {
    setEntitySearch("");
    setEntityTypeFilter("");
    setEntitySort("updated");
    setRelationshipSearch("");
    setRelationshipLabelFilter("");
    setRelationshipSort("updated");
  }, [world.id]);

  const orderedEntityTypes = useMemo(() => {
    const predefinedOrder = new Map(["Character", "Location", "Faction", "Organisation"].map((name, index) => [name, index]));
    return [...entityTypes].sort((left, right) => {
      const leftOrder = predefinedOrder.get(left.name) ?? 100;
      const rightOrder = predefinedOrder.get(right.name) ?? 100;
      return leftOrder - rightOrder || left.name.localeCompare(right.name);
    });
  }, [entityTypes]);
  const selectedEntity = useMemo(
    () => entities.find(entity => entity.id === selectedEntityId) ?? null,
    [entities, selectedEntityId],
  );
  const selectedGraphEntity = useMemo(
    () => selectedGraphNode ? entities.find(entity => entity.id === selectedGraphNode.id) ?? null : null,
    [entities, selectedGraphNode],
  );
  const selectedGraphEntityType = useMemo(
    () => selectedGraphEntity ? entityTypes.find(type => type.id === selectedGraphEntity.entity_type_id) : undefined,
    [entityTypes, selectedGraphEntity],
  );
  const selectedEntityType = useMemo(
    () => entityTypes.find(type => type.id === selectedEntityTypeId),
    [entityTypes, selectedEntityTypeId],
  );
  const selectedAttributeFields = useMemo(
    () => Object.entries(selectedEntityType?.field_schema ?? {})
      .filter(([key]) => key !== "name" && key !== "summary")
      .sort(([, left], [, right]) => left.display_order - right.display_order),
    [selectedEntityType],
  );
  const profileResource = entityResources.find(resource => resource.is_profile_image) ?? null;
  const previewResource = entityResources.find(resource => resource.id === previewResourceId) ?? null;
  const canEditContent = mode === "editor" || mode === "owner";
  const canUseOwnerFeatures = mode === "owner";
  const canManageEntityTypes = canUseOwnerFeatures && (world.role === "owner" || world.role === "co_owner");

  const entityNames = useMemo(() => new Map([
    ...(worldGraph?.nodes ?? []).map(node => [node.id, node.name] as const),
    ...entities.map(entity => [entity.id, entity.name] as const),
  ]), [entities, worldGraph]);
  const entityTypeNames = useMemo(() => new Map(entityTypes.map(type => [type.id, type.name])), [entityTypes]);
  const entityColors = useMemo(() => new Map(entities.map(entity => {
    const entityType = entityTypes.find(type => type.id === entity.entity_type_id);
    return [entity.id, getEntityTypeColor(entityType?.name ?? "", entityType?.color)];
  })), [entities, entityTypes]);
  const relationshipLabels = useMemo(() => {
    const labels = new Map<string, string>(PREDEFINED_RELATIONSHIP_LABELS.map(label => [label.toLocaleLowerCase(), label]));
    relationships.forEach(relationship => {
      const label = relationship.label.trim();
      if (label && !labels.has(label.toLocaleLowerCase())) labels.set(label.toLocaleLowerCase(), label);
    });
    return [...labels.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }, [relationships]);
  const filteredRelationships = useMemo(() => {
    const query = relationshipSearch.trim().toLowerCase();
    return relationships.filter(relationship =>
      (!relationshipLabelFilter || relationship.label.trim().toLocaleLowerCase() === relationshipLabelFilter)
      && (!query || [entityNames.get(relationship.source_entity_id), relationship.label, entityNames.get(relationship.target_entity_id)]
        .some(value => value?.toLowerCase().includes(query)))
    ).sort((a, b) => {
      const byLabel = a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true })
        || (entityNames.get(a.source_entity_id) ?? "").localeCompare(entityNames.get(b.source_entity_id) ?? "");
      if (relationshipSort === "label-asc") return byLabel;
      if (relationshipSort === "label-desc") return -byLabel;
      return (Date.parse(b.updated_at) || 0) - (Date.parse(a.updated_at) || 0) || byLabel;
    });
  }, [entityNames, relationshipSearch, relationshipLabelFilter, relationshipSort, relationships]);
  const selectedRelationshipVersion = useMemo(
    () => relationshipVersions.find(version => version.id === selectedRelationshipVersionId) ?? relationshipVersions[0] ?? null,
    [relationshipVersions, selectedRelationshipVersionId],
  );
  const relationshipCompareVersion = useMemo(
    () => relationshipVersions.find(version => version.id === relationshipCompareVersionId) ?? null,
    [relationshipCompareVersionId, relationshipVersions],
  );
  useEffect(() => {
    if (selectedRelationshipVersionId && relationshipCompareVersionId === selectedRelationshipVersionId) setRelationshipCompareVersionId("current");
  }, [relationshipCompareVersionId, selectedRelationshipVersionId]);
  const relationshipVersionChanges = useMemo(() => {
    if (!selectedRelationship || !selectedRelationshipVersion) return [];
    const fields: Array<keyof Pick<Relationship, "source_entity_id" | "target_entity_id" | "label" | "description">> = [
      "source_entity_id", "target_entity_id", "label", "description",
    ];
    return fields.filter(field => String(relationshipCompareVersion?.snapshot[field] ?? selectedRelationship[field] ?? "") !== String(selectedRelationshipVersion.snapshot[field] ?? ""))
      .map(field => ({ field, current: relationshipCompareVersion?.snapshot[field] ?? selectedRelationship[field], selected: selectedRelationshipVersion.snapshot[field] }));
  }, [relationshipCompareVersion, selectedRelationship, selectedRelationshipVersion]);
  const visibleProposals = useMemo(() => {
    if (proposalFilter === "all") return proposals;
    return proposals.filter(proposal => (
      proposal.status === proposalFilter ||
      (proposalFilter === "pending" && (proposal.status === "conflict" || proposal.status === "resolved"))
    ));
  }, [proposalFilter, proposals]);
  const selectedProposal = useMemo(
    () => visibleProposals.find(proposal => proposal.id === selectedProposalId) ?? visibleProposals[0] ?? null,
    [selectedProposalId, visibleProposals],
  );
  // A conflicted proposal is resolved directly instead of first failing an approval.
  const selectedProposalNeedsResolution = Boolean(selectedProposal?.current_snapshot)
    && (selectedProposal?.conflicting_fields.length ?? 0) > 0
    && ["pending", "conflict", "resolved"].includes(selectedProposal?.status ?? "");
  const isResolvingSelectedProposal = selectedProposalNeedsResolution
    && (selectedProposal?.status === "conflict" || resolvingProposalId === selectedProposal?.id);
  const selectedWorldVersion = useMemo(
    () => worldVersions.find(version => version.id === selectedWorldVersionId) ?? worldVersions[0] ?? null,
    [selectedWorldVersionId, worldVersions],
  );

  useEffect(() => {
    if (!selectedProposal || !isResolvingSelectedProposal) {
      setResolutionValues({});
      return;
    }
    setResolutionValues(Object.fromEntries(
      selectedProposal.conflicting_fields.map(field => [field, readSnapshotPath(selectedProposal.proposed_snapshot, field)]),
    ));
  }, [selectedProposal?.id, selectedProposal?.status, selectedProposal?.conflicting_fields.join(), isResolvingSelectedProposal]);

  useEffect(() => {
    if (activeTab === "relationships" && relationshipsWorldIdRef.current !== world.id) void loadRelationships();
    if (activeTab === "requests" && canEditContent) void loadProposals();
    if (activeTab === "versions" && canUseOwnerFeatures) void loadWorldVersions();
  }, [activeTab]);

  useEffect(() => {
    if (!isLoading && relationshipsWorldIdRef.current !== world.id) void loadRelationships();
  }, [isLoading, world.id]);

  useEffect(() => {
    if (!selectedEntityTypeId && orderedEntityTypes[0]) setSelectedEntityTypeId(orderedEntityTypes[0].id);
  }, [orderedEntityTypes, selectedEntityTypeId]);

  useEffect(() => {
    const entityIds = new Set(entities.map(entity => entity.id));
    const entityTypesById = new Map(entityTypes.map(entityType => [entityType.id, entityType]));
    const relationshipStillExists = (relationship: Relationship) =>
      entityIds.has(relationship.source_entity_id) && entityIds.has(relationship.target_entity_id);
    setRelationships(current => {
      const next = current.filter(relationshipStillExists);
      return next.length === current.length ? current : next;
    });
    setSelectedRelationship(current => current && relationshipStillExists(current) ? current : null);
    // Returning `current` when nothing changed keeps the graph props referentially
    // stable, so a refresh that found no edits does not re-render the canvas.
    setWorldGraph(current => {
      if (!current) return current;
      const nextNodes = entities.map(entity => {
        const entityType = entityTypesById.get(entity.entity_type_id);
        return {
          id: entity.id,
          name: entity.name,
          summary: entity.summary,
          entity_type_id: entity.entity_type_id,
          entity_type_name: entityType?.name ?? "Entity",
          color: entityType?.color,
          display_size: entityType?.display_size,
        };
      });
      const nextEdges = current.edges.filter(edge =>
        entityIds.has(edge.source_entity_id) && entityIds.has(edge.target_entity_id)
      );
      const nodesUnchanged =
        nextNodes.length === current.nodes.length &&
        nextNodes.every((node, index) => {
          const previous = current.nodes[index];
          return previous
            && previous.id === node.id
            && previous.name === node.name
            && previous.summary === node.summary
            && previous.entity_type_id === node.entity_type_id
            && previous.entity_type_name === node.entity_type_name
            && previous.color === node.color
            && previous.display_size === node.display_size;
        });
      if (nodesUnchanged && nextEdges.length === current.edges.length) return current;
      return { ...current, nodes: nextNodes, edges: nextEdges };
    });
    setSelectedGraphNode(current => current && entityIds.has(current.id) ? current : null);
    setSelectedGraphEdge(current => current &&
      entityIds.has(current.source_entity_id) && entityIds.has(current.target_entity_id) ? current : null);
  }, [entities, entityTypes]);

  useEffect(() => {
    if (entityResourceRevision && selectedEntityId && entityPanelMode === "detail") {
      void loadEntityDetail(selectedEntityId);
    }
  }, [entityResourceRevision]);

  function reconcileGraphEntities(graph: WorldGraph): WorldGraph {
    const latestEntities = entitiesRef.current;
    const entityIds = new Set(latestEntities.map(entity => entity.id));
    const typesById = new Map(entityTypesRef.current.map(entityType => [entityType.id, entityType]));
    const serverEdgeIds = new Set(graph.edges.map(edge => edge.id));
    const localEdges = [...localGraphEdgesRef.current.values()].filter(edge =>
      !serverEdgeIds.has(edge.id) &&
      entityIds.has(edge.source_entity_id) &&
      entityIds.has(edge.target_entity_id)
    );
    return {
      ...graph,
      nodes: latestEntities.map(entity => {
        const entityType = typesById.get(entity.entity_type_id);
        return {
          id: entity.id,
          name: entity.name,
          summary: entity.summary,
          entity_type_id: entity.entity_type_id,
          entity_type_name: entityType?.name ?? "Entity",
          color: entityType?.color,
          display_size: entityType?.display_size,
        };
      }),
      edges: [
        ...graph.edges.filter(edge =>
          entityIds.has(edge.source_entity_id) && entityIds.has(edge.target_entity_id)
        ),
        ...localEdges,
      ],
    };
  }

  async function refreshWorldGraph() {
    invalidateWorldGraphCache(world.id);
    try {
      const graph = await getWorldGraph(api, world.id);
      const reconciledGraph = reconcileGraphEntities(graph);
      setWorldGraph(reconciledGraph);
      setSelectedGraphNode(current => {
        if (!current) return null;
        return reconciledGraph.nodes.find(node => node.id === current.id) ?? null;
      });
      setSelectedGraphEdge(current => {
        if (!current) return null;
        return reconciledGraph.edges.find(edge => edge.id === current.id) ?? null;
      });
    } catch {
      setWorldGraph({ world_id: world.id, nodes: [], edges: [] });
      setSelectedGraphNode(null);
      setSelectedGraphEdge(null);
    }
  }

  useEffect(() => {
    let isCancelled = false;

    async function loadWorldGraph() {
      try {
        const graph = await getWorldGraph(api, world.id);
        if (!isCancelled) setWorldGraph(reconcileGraphEntities(graph));
      } catch {
        if (!isCancelled) setWorldGraph({ world_id: world.id, nodes: [], edges: [] });
      }
    }

    void loadWorldGraph();
    return () => {
      isCancelled = true;
    };
  }, [api, world.id]);

  useEffect(() => {
    const allowedInitialTab = initialTab && (world.role !== "viewer" || ["overview", "entities", "relationships", "forum"].includes(initialTab)) && (initialTab !== "settings" || world.role === "owner" || world.role === "co_owner");
    setActiveTab(allowedInitialTab ? initialTab : "overview");
    setOverviewMode("graph");
    setRelationships([]);
    setEntityPanelMode("closed");
    setEntityDetailTab("overview");
    setSelectedEntityId(null);
    setSelectedEntityTypeId("");
    setEntityResources([]);
    setEntityVersions([]);
    setEntityDetailRelationships([]);
    replaceResourceUrls({});
    setSelectedRelationship(null);
    setPendingRemoveRelationship(null);
    setShowRelationshipForm(false);
    setEditingRelationship(null);
    setRelationshipDetailTab("overview");
    setRelationshipVersions([]);
    setSelectedRelationshipVersionId(null);
    setRelationshipCompareVersionId("current");
    setRelationshipRollbackTarget(null);
    setSelectedGraphNode(null);
    setSelectedGraphEdge(null);
    setWorldGraph(null);
    localGraphEdgesRef.current.clear();
    setProposals([]);
    setSelectedProposalId(initialProposalId ?? null);
    setEditingProposalId(null);
    setProposalFilter(initialProposalId ? "all" : "pending");
    setProposalMessage("");
    setResolutionValues({});
    setResolvingProposalId(null);
    setWorldVersions([]);
    setSelectedWorldVersionId(null);
    setWorldVersionMessage("");
    setEntityRollbackTarget(null);
  }, [world.id, initialTab, initialProposalId]);

  const tabs: { id: WorldTab; label: string; icon: typeof BookOpen }[] = [
    { id: "overview", label: "World Overview", icon: Network },
    { id: "entities", label: "Entities", icon: List },
    { id: "relationships", label: "Relationships", icon: Network },
    { id: "assistant", label: "AI Assistant", icon: Bot },
    { id: "forum", label: "Forum", icon: MessageCircle },
    { id: "requests", label: "Pull Request", icon: GitPullRequest },
    { id: "versions", label: "Version Control", icon: GitBranch },
    { id: "settings", label: "Settings", icon: Settings },
  ];
  const visibleTabs = tabs.filter(tab => {
    if (mode === "viewer") return ["overview", "entities", "relationships", "forum"].includes(tab.id);
    if (tab.id === "versions") return canUseOwnerFeatures;
    if (mode === "editor") return tab.id !== "settings";
    return true;
  });

  // A manager changed this user's role while the world is open: stay on the current tab
  // when the new role still allows it, drop editors it no longer allows, and reload role-scoped lists.
  const accessRef = useRef({ worldId: world.id, role: world.role });
  useEffect(() => {
    const previous = accessRef.current;
    accessRef.current = { worldId: world.id, role: world.role };
    if (previous.worldId !== world.id || previous.role === world.role) return;
    setEditingProposalId(null);
    if (!canEditContent) {
      setShowRelationshipForm(false);
      setEditingRelationship(null);
      if (entityPanelMode !== "closed" && entityPanelMode !== "detail") closeEntityPanel();
    }
    if (!visibleTabs.some(tab => tab.id === activeTab)) {
      setActiveTab("overview");
      return;
    }
    if (activeTab === "requests") void loadProposals();
    if (activeTab === "versions") void loadWorldVersions();
  }, [world.id, world.role]);

  const pendingImageUrl = useMemo(
    () => pendingImage ? URL.createObjectURL(pendingImage) : "",
    [pendingImage],
  );

  useEffect(() => () => {
    if (pendingImageUrl) URL.revokeObjectURL(pendingImageUrl);
  }, [pendingImageUrl]);

  useEffect(() => () => {
    entityDetailRequestRef.current += 1;
    Object.values(resourceUrlCacheRef.current).forEach(url => URL.revokeObjectURL(url));
  }, []);

  function replaceResourceUrls(nextUrls: Record<string, string>) {
    resourceUrlsRef.current = nextUrls;
    setResourceUrls(nextUrls);
  }

  function loadResourceImages(requestId: number, resources: EntityResource[]) {
    async function loadResourceImage(resource: EntityResource) {
      const cachedUrl = resourceUrlCacheRef.current[resource.id];
      if (cachedUrl) {
        if (requestId === entityDetailRequestRef.current) {
          const nextUrls = { ...resourceUrlsRef.current, [resource.id]: cachedUrl };
          resourceUrlsRef.current = nextUrls;
          setResourceUrls(nextUrls);
        }
        return;
      }
      try {
        const blob = await binaryApi(resource.resource_url);
        const url = URL.createObjectURL(blob);
        if (requestId !== entityDetailRequestRef.current) {
          URL.revokeObjectURL(url);
          return;
        }
        resourceUrlCacheRef.current[resource.id] = url;
        const nextUrls = { ...resourceUrlsRef.current, [resource.id]: url };
        resourceUrlsRef.current = nextUrls;
        setResourceUrls(nextUrls);
      } catch {
        // A failed image must not prevent the rest of the entity detail from rendering.
      }
    }

    const primaryResource = resources.find(resource => resource.is_profile_image) ?? resources[0];
    const remainingResources = resources.filter(resource => resource.id !== primaryResource?.id);
    void (async () => {
      if (primaryResource) await loadResourceImage(primaryResource);
      if (requestId !== entityDetailRequestRef.current) return;
      remainingResources.forEach(resource => void loadResourceImage(resource));
    })();
  }

  async function loadEntityDetail(entityId: string) {
    const requestId = entityDetailRequestRef.current + 1;
    entityDetailRequestRef.current = requestId;
    setEntityDetailLoading(true);
    setEntityDetailMessage("");
    setEntityDetailRelationships([]);
    setEntityVersions([]);
    setEntityResources([]);
    setPreviewResourceId(null);
    replaceResourceUrls({});
    try {
      const relationshipsPromise = listEntityRelationships(api, entityId);
      const versionsPromise = listEntityVersions(api, entityId);
      const resourcesPromise = api<EntityResource[]>(`/entities/${entityId}/resources`);

      void resourcesPromise.then(resources => {
        if (requestId !== entityDetailRequestRef.current) return;
        setEntityResources(resources);
        setPreviewResourceId(current => current && resources.some(item => item.id === current) ? current : resources[0]?.id ?? null);
        loadResourceImages(requestId, resources);
      }).catch(() => {
        // The main Promise.all below reports resource metadata failures.
      });

      const [related, versions] = await Promise.all([
        relationshipsPromise,
        versionsPromise,
        resourcesPromise,
      ]);
      if (requestId !== entityDetailRequestRef.current) {
        return;
      }
      setEntityDetailRelationships(related);
      setEntityVersions(versions);
      setEntityDetailLoading(false);
    } catch (error) {
      if (requestId === entityDetailRequestRef.current) {
        setEntityDetailMessage(error instanceof Error ? error.message : "Could not load entity details.");
      }
    } finally {
      if (requestId === entityDetailRequestRef.current) setEntityDetailLoading(false);
    }
  }

  async function confirmRollbackEntityVersion() {
    if (!selectedEntityId || !selectedEntity || !entityRollbackTarget) return;
    const target = entityRollbackTarget;
    setEntityDetailLoading(true);
    setEntityDetailMessage("");
    try {
      if (world.role === "editor") {
        await submitEntityProposal(api, {
          world_id: world.id,
          entity_id: selectedEntity.id,
          entity_type_id: String(target.snapshot.entity_type_id || selectedEntity.entity_type_id),
          name: String(target.snapshot.name || selectedEntity.name),
          summary: String(target.snapshot.summary || ""),
          body: String(target.snapshot.body || ""),
          attributes: (target.snapshot.attributes as Record<string, unknown>) || {},
          action_type: "rollback",
          rollback_target_version_id: target.id,
        });
        setEntityRollbackTarget(null);
        setEntityDetailMessage(`Rollback to version ${target.version_no} was submitted for owner review.`);
        return;
      }
      await rollbackEntityVersion(api, selectedEntityId, target.id);
      setEntityRollbackTarget(null);
      onRefresh();
      await loadEntityDetail(selectedEntityId);
      await refreshWorldGraph();
      setEntityDetailMessage(`Rolled back only this entity to version ${target.version_no}. A new version was recorded.`);
    } catch (error) {
      setEntityDetailMessage(error instanceof Error ? error.message : "Could not roll back this entity.");
    } finally {
      setEntityDetailLoading(false);
    }
  }

  async function handleEntitySubmit(event: FormEvent<HTMLFormElement>) {
    if (entitySubmitInFlightRef.current) {
      event.preventDefault();
      return;
    }
    entitySubmitInFlightRef.current = true;
    try {
      const saved = entityPanelMode === "edit" && selectedEntity
        ? await onUpdateEntity(event, selectedEntity, pendingImage)
        : await onCreateEntity(event, pendingImage);
      if (!saved) return;
      setSelectedEntityId(saved.id);
      setSelectedEntityTypeId(saved.entity_type_id);
      setPendingImage(null);
      setEntityPanelMode("detail");
      setEntityDetailTab("overview");
      void loadEntityDetail(saved.id);
    } finally {
      entitySubmitInFlightRef.current = false;
    }
  }

  function openEntityDetail(entity: Entity, detailTab: EntityDetailTab = "overview") {
    setSelectedEntityId(entity.id);
    setSelectedEntityTypeId(entity.entity_type_id);
    setEntityPanelMode("detail");
    setEntityDetailTab(detailTab);
    setPendingImage(null);
    setEntityCropSource(null);
    void loadEntityDetail(entity.id);
  }

  function selectGraphNode(node: GraphNode | null) {
    setSelectedGraphNode(node);
    if (!node) return;
    const entity = entities.find(candidate => candidate.id === node.id);
    if (!entity) return;
    setSelectedEntityId(entity.id);
    setSelectedEntityTypeId(entity.entity_type_id);
    setEntityDetailTab("overview");
    setPendingImage(null);
    void loadEntityDetail(entity.id);
  }

  function openSelectedGraphEntityEditor() {
    if (!selectedGraphEntity) return;
    setActiveTab("entities");
    openEntityEditor(selectedGraphEntity);
  }

  async function duplicateSelectedGraphEntity() {
    if (!selectedGraphEntity) return;
    const duplicate = await onDuplicateEntity(selectedGraphEntity);
    if (!duplicate) return;
    await refreshWorldGraph();
    setActiveTab("entities");
    openEntityDetail(duplicate);
  }

  async function removeSelectedGraphEntity() {
    if (!selectedGraphEntity) return;
    const deleted = await onDeleteEntity(selectedGraphEntity);
    if (!deleted) return;
    setSelectedGraphNode(null);
    await refreshWorldGraph();
  }

  function openEntityEditor(entity: Entity) {
    setSelectedEntityId(entity.id);
    setSelectedEntityTypeId(entity.entity_type_id);
    setPendingImage(null);
    setEntityPanelMode("edit");
  }

  function openNewEntityEditor() {
    setSelectedEntityId(null);
    setEntityPanelMode("create");
    setSelectedEntityTypeId(orderedEntityTypes[0]?.id ?? "");
    setPendingImage(null);
  }

  async function removeSelectedEntity() {
    if (!selectedEntity) return;
    const deleted = await onDeleteEntity(selectedEntity);
    if (deleted) closeEntityPanel();
  }

  function closeEntityPanel() {
    entityDetailRequestRef.current += 1;
    setSelectedEntityId(null);
    setEntityPanelMode("closed");
    setPendingImage(null);
    setEntityCropSource(null);
    setEntityDetailMessage("");
    setEntityResources([]);
    setEntityVersions([]);
    setEntityDetailRelationships([]);
    replaceResourceUrls({});
  }

  function chooseEntityImage(file?: File) {
    setEntityDetailMessage("");
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setEntityDetailMessage("Choose a PNG, JPG or WebP image.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setEntityDetailMessage("Images must be 20 MB or smaller.");
      return;
    }
    setEntityCropName(file.name.replace(/\.[^.]+$/, "") + "-profile.jpg");
    setEntityCropSource(file);
  }

  function handleImageDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setImageDragActive(false);
    chooseEntityImage(event.dataTransfer.files[0]);
  }

  async function downloadResource(resource: EntityResource) {
    try {
      const blob = await binaryApi(`${resource.resource_url}?download=true`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = resource.original_filename || resource.title || "entity-image";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setEntityDetailMessage(error instanceof Error ? error.message : "Could not download the image.");
    }
  }

  async function duplicateSelectedEntity() {
    if (!selectedEntity) return;
    const duplicate = await onDuplicateEntity(selectedEntity);
    if (!duplicate) return;
    setSelectedEntityId(duplicate.id);
    setSelectedEntityTypeId(duplicate.entity_type_id);
    setEntityPanelMode("detail");
    await loadEntityDetail(duplicate.id);
  }

  async function handleCreateEntityType(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setCustomTypeMessage("");
    const created = await onCreateEntityType({
      name: String(data.get("name") || "").trim(),
      color: customTypeColor,
    });
    if (!created) return;
    setSelectedEntityTypeId(created.id);
    setCustomTypeMessage(`Created ${created.name}. It is now available when creating or editing entities.`);
    window.setTimeout(() => {
      setEntityPanelMode("create");
      setCustomTypeMessage("");
    }, 700);
  }

  function loadRelationships(force = false): Promise<void> {
    if (!force && relationshipsWorldIdRef.current === world.id) return Promise.resolve();
    if (relationshipLoadPromiseRef.current) return relationshipLoadPromiseRef.current;

    const requestedWorldId = world.id;
    const request = (async () => {
      setIsRelationshipLoading(true);
      setRelationshipMessage("");
      try {
        const list = await listWorldRelationships(api, requestedWorldId);
        relationshipsWorldIdRef.current = requestedWorldId;
        setRelationships(list);
        setSelectedRelationship(current => current ? list.find(item => item.id === current.id) ?? null : list[0] ?? null);
      } catch (error) {
        setRelationshipMessage(error instanceof Error ? error.message : "Could not load relationships.");
      } finally {
        setIsRelationshipLoading(false);
        relationshipLoadPromiseRef.current = null;
      }
    })();
    relationshipLoadPromiseRef.current = request;
    return request;
  }

  async function handleRelationshipSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      source_entity_id: String(data.get("source_entity_id")),
      target_entity_id: String(data.get("target_entity_id")),
      label: String(data.get("label")).trim(),
      description: String(data.get("description") || "").trim(),
    };
    setProposalToast(null);
    setIsRelationshipLoading(true);
    setRelationshipMessage("");

    if (world.role !== "editor" && !editingRelationship) {
      const now = new Date().toISOString();
      const pendingId = `pending-${Date.now()}`;
      const pendingRelationship: Relationship = {
        id: pendingId,
        world_id: world.id,
        ...payload,
        current_version: 1,
        created_at: now,
        updated_at: now,
      };
      const pendingEdge: GraphEdge = {
        id: pendingId,
        source_entity_id: payload.source_entity_id,
        target_entity_id: payload.target_entity_id,
        label: payload.label,
        description: payload.description,
      };
      localGraphEdgesRef.current.set(pendingId, pendingEdge);
      setRelationships(current => [pendingRelationship, ...current]);
      setWorldGraph(current => current ? {
        ...current,
        edges: [...current.edges.filter(edge => edge.id !== pendingId), pendingEdge],
      } : current);
      setSelectedRelationship(pendingRelationship);
      setShowRelationshipForm(false);
      setIsRelationshipLoading(false);
      setRelationshipMessage("");

      try {
        const saved = await createRelationship(api, { world_id: world.id, ...payload });
        const savedEdge: GraphEdge = {
          id: saved.id,
          source_entity_id: saved.source_entity_id,
          target_entity_id: saved.target_entity_id,
          label: saved.label,
          description: saved.description,
        };
        localGraphEdgesRef.current.delete(pendingId);
        localGraphEdgesRef.current.set(saved.id, savedEdge);
        setRelationships(current => current.map(item => item.id === pendingId ? saved : item));
        setWorldGraph(current => current ? {
          ...current,
          edges: [...current.edges.filter(edge => edge.id !== pendingId && edge.id !== saved.id), savedEdge],
        } : current);
        setSelectedRelationship(current => current?.id === pendingId ? saved : current);
        relationshipsWorldIdRef.current = world.id;
        invalidateWorldGraphCache(world.id);
        setRelationshipMessage("");
      } catch (error) {
        localGraphEdgesRef.current.delete(pendingId);
        setRelationships(current => current.filter(item => item.id !== pendingId));
        setWorldGraph(current => current ? {
          ...current,
          edges: current.edges.filter(edge => edge.id !== pendingId),
        } : current);
        setSelectedRelationship(current => current?.id === pendingId ? null : current);
        setShowRelationshipForm(true);
        setRelationshipMessage(error instanceof Error ? error.message : "Could not create the relationship.");
      }
      return;
    }

    try {
      if (world.role === "editor") {
        await submitRelationshipProposal(api, {
          world_id: world.id,
          relationship_id: editingRelationship?.id ?? null,
          ...payload,
          action_type: editingRelationship ? "update" : "create",
        });
        setRelationshipMessage("");
        setProposalToast({ message: "Relationship proposal submitted successfully.", type: "success" });
        setShowRelationshipForm(false);
        setEditingRelationship(null);
        setIsRelationshipLoading(false);
        return;
      }
      const original = editingRelationship!;
      const optimistic: Relationship = {
        ...original,
        ...payload,
        current_version: original.current_version + 1,
        updated_at: new Date().toISOString(),
      };
      const optimisticEdge: GraphEdge = {
        id: optimistic.id,
        source_entity_id: optimistic.source_entity_id,
        target_entity_id: optimistic.target_entity_id,
        label: optimistic.label,
        description: optimistic.description,
      };
      localGraphEdgesRef.current.set(optimistic.id, optimisticEdge);
      setSelectedRelationship(optimistic);
      setShowRelationshipForm(false);
      setEditingRelationship(null);
      setRelationships(current => [optimistic, ...current.filter(item => item.id !== optimistic.id)]);
      setWorldGraph(current => current ? {
        ...current,
        edges: [...current.edges.filter(edge => edge.id !== optimistic.id), optimisticEdge],
      } : current);
      relationshipsWorldIdRef.current = world.id;
      invalidateWorldGraphCache(world.id);
      setIsRelationshipLoading(false);
      try {
        const saved = await updateRelationship(api, original.id, payload);
        const savedEdge: GraphEdge = {
          id: saved.id,
          source_entity_id: saved.source_entity_id,
          target_entity_id: saved.target_entity_id,
          label: saved.label,
          description: saved.description,
        };
        localGraphEdgesRef.current.set(saved.id, savedEdge);
        setSelectedRelationship(current => current?.id === saved.id ? saved : current);
        setRelationships(current => [saved, ...current.filter(item => item.id !== saved.id)]);
        setWorldGraph(current => current ? {
          ...current,
          edges: [...current.edges.filter(edge => edge.id !== saved.id), savedEdge],
        } : current);
      } catch (error) {
        const originalEdge: GraphEdge = {
          id: original.id,
          source_entity_id: original.source_entity_id,
          target_entity_id: original.target_entity_id,
          label: original.label,
          description: original.description,
        };
        localGraphEdgesRef.current.set(original.id, originalEdge);
        setSelectedRelationship(original);
        setRelationships(current => [original, ...current.filter(item => item.id !== original.id)]);
        setWorldGraph(current => current ? {
          ...current,
          edges: [...current.edges.filter(edge => edge.id !== original.id), originalEdge],
        } : current);
        setEditingRelationship(original);
        setShowRelationshipForm(true);
        throw error;
      }
    } catch (error) {
      if (world.role === "editor") {
        setRelationshipMessage("");
        setProposalToast({ message: error instanceof Error ? error.message : "Failed to submit proposal. Please try again.", type: "error" });
      } else {
        setRelationshipMessage(error instanceof Error ? error.message : "Could not save the relationship.");
      }
      setIsRelationshipLoading(false);
    }
  }

  function closeRelationshipEditor() {
    setShowRelationshipForm(false);
    setEditingRelationship(null);
    setRelationshipMessage("");
  }

  async function handleRemoveRelationship() {
    if (!selectedRelationship) return;
    setPendingRemoveRelationship(selectedRelationship);
  }

  async function confirmRemoveRelationship() {
    if (!pendingRemoveRelationship) return;
    setIsRelationshipLoading(true);
    try {
      if (world.role === "editor") {
        await submitRelationshipProposal(api, {
          world_id: world.id,
          relationship_id: pendingRemoveRelationship.id,
          source_entity_id: pendingRemoveRelationship.source_entity_id,
          target_entity_id: pendingRemoveRelationship.target_entity_id,
          label: pendingRemoveRelationship.label,
          description: pendingRemoveRelationship.description,
          action_type: "delete",
        });
        setRelationshipMessage("Submitted relationship removal proposal for owner review.");
        setPendingRemoveRelationship(null);
        setIsRelationshipLoading(false);
        return;
      }
      const removed = pendingRemoveRelationship;
      const removedLocalEdge = localGraphEdgesRef.current.get(removed.id);
      localGraphEdgesRef.current.delete(removed.id);
      setPendingRemoveRelationship(null);
      setSelectedRelationship(null);
      setRelationships(current => current.filter(item => item.id !== removed.id));
      setWorldGraph(current => current ? {
        ...current,
        edges: current.edges.filter(edge => edge.id !== removed.id),
      } : current);
      setSelectedGraphEdge(current => current?.id === removed.id ? null : current);
      invalidateWorldGraphCache(world.id);
      setIsRelationshipLoading(false);
      try {
        await deleteRelationship(api, removed.id);
      } catch (error) {
        if (removedLocalEdge) localGraphEdgesRef.current.set(removed.id, removedLocalEdge);
        setRelationships(current => current.some(item => item.id === removed.id) ? current : [removed, ...current]);
        setWorldGraph(current => current ? {
          ...current,
          edges: current.edges.some(edge => edge.id === removed.id) ? current.edges : [
            ...current.edges,
            {
              id: removed.id,
              source_entity_id: removed.source_entity_id,
              target_entity_id: removed.target_entity_id,
              label: removed.label,
              description: removed.description,
            },
          ],
        } : current);
        setSelectedRelationship(removed);
        throw error;
      }
    } catch (error) {
      setRelationshipMessage(error instanceof Error ? error.message : "Could not remove the relationship.");
      setPendingRemoveRelationship(null);
      setIsRelationshipLoading(false);
    }
  }

  async function handleDuplicateRelationship() {
    if (!selectedRelationship || isRelationshipLoading) return;
    setIsRelationshipLoading(true);
    setRelationshipMessage("");
    try {
      if (world.role === "editor") {
        await submitRelationshipProposal(api, {
          world_id: world.id,
          source_entity_id: selectedRelationship.source_entity_id,
          target_entity_id: selectedRelationship.target_entity_id,
          label: `Copy of ${selectedRelationship.label}`,
          description: selectedRelationship.description,
          action_type: "create",
        });
        setRelationshipMessage("Submitted duplicate relationship proposal for owner review.");
        setIsRelationshipLoading(false);
        return;
      }
      await createRelationship(api, {
        world_id: world.id,
        source_entity_id: selectedRelationship.source_entity_id,
        target_entity_id: selectedRelationship.target_entity_id,
        label: `Copy of ${selectedRelationship.label}`,
        description: selectedRelationship.description,
      });
      await refreshWorldGraph();
      await loadRelationships(true);
    } catch (error) {
      setRelationshipMessage(error instanceof Error ? error.message : "Could not duplicate the relationship.");
      setIsRelationshipLoading(false);
    }
  }

  async function openRelationshipHistory() {
    if (!selectedRelationship) return;
    setRelationshipDetailTab("history");
    setIsRelationshipLoading(true);
    setRelationshipMessage("");
    try {
      const versions = await listRelationshipVersions(api, selectedRelationship.id);
      setRelationshipVersions(versions);
      setRelationshipCompareVersionId(current => current !== "current" && versions.some(version => version.id === current) ? current : "current");
      setSelectedRelationshipVersionId(current => current && versions.some(version => version.id === current)
        ? current
        : versions[0]?.id ?? null);
    } catch (error) {
      setRelationshipMessage(error instanceof Error ? error.message : "Could not load relationship history.");
    } finally {
      setIsRelationshipLoading(false);
    }
  }

  function relationshipVersionValue(field: string, value: unknown) {
    if (field === "source_entity_id" || field === "target_entity_id") return entityNames.get(String(value)) ?? "Missing entity";
    return String(value || "Empty");
  }

  async function confirmRollbackRelationshipVersion() {
    if (!selectedRelationship || !relationshipRollbackTarget) return;
    const target = relationshipRollbackTarget;
    setIsRelationshipLoading(true);
    setRelationshipMessage("");
    try {
      if (world.role === "editor") {
        await submitRelationshipProposal(api, {
          world_id: world.id,
          relationship_id: selectedRelationship.id,
          source_entity_id: String(target.snapshot.source_entity_id),
          target_entity_id: String(target.snapshot.target_entity_id),
          label: String(target.snapshot.label),
          description: String(target.snapshot.description || ""),
          action_type: "rollback",
        });
        setRelationshipRollbackTarget(null);
        setRelationshipMessage(`Rollback to version ${target.version_no} was submitted for owner review.`);
        return;
      }
      const restored = await rollbackRelationshipVersion(api, selectedRelationship.id, target.id);
      setRelationshipRollbackTarget(null);
      setSelectedRelationship(restored);
      setRelationships(current => [restored, ...current.filter(item => item.id !== restored.id)]);
      await openRelationshipHistory();
      await refreshWorldGraph();
      setRelationshipMessage(`Rolled back only this relationship to version ${target.version_no}. A new version was recorded.`);
    } catch (error) {
      setRelationshipMessage(error instanceof Error ? error.message : "Could not roll back this relationship.");
    } finally {
      setIsRelationshipLoading(false);
    }
  }

  function formatRelationshipDate(value: string) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  }

  function formatVersionDate(value: string) {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "medium",
    }).format(new Date(value));
  }

  async function loadProposals() {
    setIsProposalLoading(true);
    setProposalMessage("");
    try {
      const list = await listWorldProposals(api, world.id);
      setProposals(list);
      if (initialProposalId && !list.some(item => item.id === initialProposalId)) setProposalMessage("This pull request is no longer available. You can browse the remaining pull requests.");
      setSelectedProposalId(current => current && list.some(item => item.id === current) ? current : null);
    } catch (error) {
      setProposalMessage(error instanceof Error ? error.message : "Could not load pull requests.");
    } finally {
      setIsProposalLoading(false);
    }
  }

  async function loadWorldVersions() {
    setIsWorldVersionLoading(true);
    setWorldVersionMessage("");
    try {
      const [list, removedEntities, removedRelationships] = await Promise.all([
        listWorldVersions(api, world.id),
        listDeletedEntities(api, world.id),
        listDeletedRelationships(api, world.id),
      ]);
      setWorldVersions(list);
      setDeletedEntities(removedEntities);
      setDeletedRelationships(removedRelationships);
      setSelectedWorldVersionId(current => current && list.some(item => item.id === current) ? current : list[0]?.id ?? null);
    } catch (error) {
      setWorldVersionMessage(error instanceof Error ? error.message : "Could not load world versions.");
    } finally {
      setIsWorldVersionLoading(false);
    }
  }

  async function handleReviewProposal(proposal: EntityProposal, decision: Extract<ProposalStatus, "approved" | "rejected">) {
    setIsProposalLoading(true);
    setProposalMessage("");
    try {
      const reviewed = await reviewProposal(api, proposal, decision);
      setProposals(current => current.map(item => item.id === reviewed.id ? reviewed : item));
      setSelectedProposalId(reviewed.id);
      if (reviewed.status === "approved") {
        onRefresh();
        void refreshWorldGraph();
        if (reviewed.target_type === "image") {
          if ("cover_image_updated_at" in reviewed.proposed_snapshot) {
            onWorldUpdated?.({ ...world, cover_image_updated_at: reviewed.proposed_snapshot.cover_image_updated_at
              ? String(reviewed.proposed_snapshot.cover_image_updated_at) : null });
          }
          if (selectedEntityId) void loadEntityDetail(selectedEntityId);
        }
        if (activeTab === "versions") void loadWorldVersions();
        setProposalMessage("Proposal approved and merged.");
      } else if (reviewed.status === "conflict") {
        setProposalMessage("Proposal has field conflicts and needs manual resolution.");
      } else {
        setProposalMessage("Proposal rejected.");
      }
    } catch (error) {
      setProposalMessage(error instanceof Error ? error.message : "Could not review this proposal.");
    } finally {
      setIsProposalLoading(false);
    }
  }

  async function handleProposalEditSubmit(event: FormEvent<HTMLFormElement>, proposal: EntityProposal) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setIsProposalLoading(true);
    setProposalMessage("");
    try {
      const updated = proposal.target_type === "relationship"
        ? await updateRelationshipProposal(api, proposal.id, {
            world_id: proposal.world_id,
            relationship_id: proposal.relationship_id ?? null,
            source_entity_id: String(data.get("source_entity_id")),
            target_entity_id: String(data.get("target_entity_id")),
            label: String(data.get("label")).trim(),
            description: String(data.get("description") || "").trim(),
            action_type: proposal.action_type as "create" | "update" | "delete" | "rollback",
          })
        : await updateEntityProposal(api, proposal.id, {
            world_id: proposal.world_id,
            entity_id: proposal.entity_id ?? null,
            entity_type_id: String(data.get("entity_type_id")),
            name: String(data.get("name") || "").trim(),
            summary: String(data.get("summary") || "").trim(),
            body: "",
            attributes: proposalEntityAttributesFromForm(data, String(data.get("entity_type_id"))),
            action_type: proposal.action_type as "create" | "update" | "delete" | "rollback",
          });
      setProposals(current => current.map(item => item.id === updated.id ? updated : item));
      setSelectedProposalId(updated.id);
      setEditingProposalId(null);
      setProposalMessage("Pull request updated.");
    } catch (error) {
      setProposalMessage(error instanceof Error ? error.message : "Could not update this pull request.");
    } finally {
      setIsProposalLoading(false);
    }
  }

  async function handleResolveProposal(proposal: EntityProposal) {
    setIsProposalLoading(true);
    setProposalMessage("");
    try {
      const resolvedSnapshot = JSON.parse(JSON.stringify(proposal.resolved_snapshot ?? proposal.proposed_snapshot)) as Record<string, unknown>;
      proposal.conflicting_fields.forEach(field => setSnapshotPath(resolvedSnapshot, field, resolutionValues[field] ?? ""));
      const resolved = await resolveProposal(api, proposal, resolvedSnapshot);
      setProposals(current => current.map(item => item.id === resolved.id ? resolved : item));
      setSelectedProposalId(resolved.id);
      setProposalMessage("Conflict resolution saved. Review the result, then approve to merge.");
    } catch (error) {
      setProposalMessage(error instanceof Error ? error.message : "Could not save conflict resolution.");
    } finally {
      setIsProposalLoading(false);
    }
  }

  async function restoreDeletedEntity(entity: Entity) {
    setIsWorldVersionLoading(true);
    setWorldVersionMessage("");
    try {
      const latestDeletedEntities = await listDeletedEntities(api, world.id);
      setDeletedEntities(latestDeletedEntities);
      if (!latestDeletedEntities.some(item => item.id === entity.id)) {
        onRefresh();
        await refreshWorldGraph();
        setWorldVersionMessage(`${entity.name} is already active. The recovery list has been refreshed.`);
        return;
      }
      const versions = await listEntityVersions(api, entity.id);
      const target = versions.find(version => !Boolean(version.snapshot.is_deleted));
      if (!target) throw new Error("No active version is available for this entity.");
      await rollbackEntityVersion(api, entity.id, target.id);
      onRefresh();
      await refreshWorldGraph();
      await loadWorldVersions();
      setWorldVersionMessage(`Restored ${entity.name} as a new entity version.`);
    } catch (error) {
      setWorldVersionMessage(error instanceof Error ? error.message : "Could not restore this entity.");
    } finally {
      setIsWorldVersionLoading(false);
    }
  }

  async function restoreDeletedRelationship(relationship: Relationship) {
    setIsWorldVersionLoading(true);
    setWorldVersionMessage("");
    try {
      const latestDeletedRelationships = await listDeletedRelationships(api, world.id);
      setDeletedRelationships(latestDeletedRelationships);
      if (!latestDeletedRelationships.some(item => item.id === relationship.id)) {
        await refreshWorldGraph();
        setWorldVersionMessage(`Relationship ${relationship.label} is already active. The recovery list has been refreshed.`);
        return;
      }
      const versions = await listRelationshipVersions(api, relationship.id);
      const target = versions.find(version => !Boolean(version.snapshot.is_deleted));
      if (!target) throw new Error("No active version is available for this relationship.");
      await rollbackRelationshipVersion(api, relationship.id, target.id);
      await refreshWorldGraph();
      await loadWorldVersions();
      setWorldVersionMessage(`Restored relationship ${relationship.label} as a new version.`);
    } catch (error) {
      setWorldVersionMessage(error instanceof Error ? error.message : "Could not restore this relationship.");
    } finally {
      setIsWorldVersionLoading(false);
    }
  }

  async function openWorldChangeHistory(change: WorldVersionChange) {
    setWorldVersionMessage("");
    if (change.target_type === "entity") {
      const entity = entities.find(item => item.id === change.target_id);
      if (!entity) {
        setWorldVersionMessage(`${change.target_name} is deleted. Restore it from Deleted objects before opening its history.`);
        document.getElementById("deleted-object-recovery-title")?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      setActiveTab("entities");
      openEntityDetail(entity, "history");
      return;
    }
    if (change.target_type !== "relationship") return;
    setIsWorldVersionLoading(true);
    try {
      const list = await listWorldRelationships(api, world.id);
      const relationship = list.find(item => item.id === change.target_id);
      if (!relationship) {
        setWorldVersionMessage(`${change.target_name} is deleted. Restore it from Deleted objects before opening its history.`);
        document.getElementById("deleted-object-recovery-title")?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      const versions = await listRelationshipVersions(api, relationship.id);
      relationshipsWorldIdRef.current = world.id;
      setRelationships(list);
      setSelectedRelationship(relationship);
      setRelationshipDetailTab("history");
      setRelationshipVersions(versions);
      setSelectedRelationshipVersionId(versions[0]?.id ?? null);
      setActiveTab("relationships");
    } catch (error) {
      setWorldVersionMessage(error instanceof Error ? error.message : "Could not open this object's history.");
    } finally {
      setIsWorldVersionLoading(false);
    }
  }

  function setAllConflictValues(proposal: EntityProposal, source: "current" | "proposal") {
    const snapshot = source === "current" ? proposal.current_snapshot ?? {} : proposal.proposed_snapshot;
    setResolutionValues(Object.fromEntries(
      proposal.conflicting_fields.map(field => [field, readSnapshotPath(snapshot, field)]),
    ));
  }

  function conflictValueSelected(field: string, value: unknown) {
    return JSON.stringify(resolutionValues[field] ?? "") === JSON.stringify(value ?? "");
  }

  function isEditableConflictField(field: string) {
    return !["entity_type_id", "source_entity_id", "target_entity_id", "is_deleted"].includes(field);
  }

  function readSnapshotPath(snapshot: Record<string, unknown>, path: string): unknown {
    return path.split(".").reduce<unknown>((current, key) => {
      if (current && typeof current === "object" && key in current) {
        return (current as Record<string, unknown>)[key];
      }
      return "";
    }, snapshot);
  }

  function setSnapshotPath(snapshot: Record<string, unknown>, path: string, value: unknown) {
    const keys = path.split(".");
    let current = snapshot;
    keys.slice(0, -1).forEach(key => {
      const next = current[key];
      if (!next || typeof next !== "object" || Array.isArray(next)) current[key] = {};
      current = current[key] as Record<string, unknown>;
    });
    current[keys[keys.length - 1]] = value;
  }

  function formatProposalValue(value: unknown, field = "") {
    if (value === null || value === undefined || value === "") return "empty";
    if (field === "source_entity_id" || field === "target_entity_id" || field === "entity_id") {
      return entityNames.get(String(value)) ?? String(value);
    }
    if (field === "entity_type_id") {
      return entityTypeNames.get(String(value)) ?? String(value);
    }
    if (field === "is_deleted") return value ? "removed" : "active";
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  }

  function proposalFieldLabel(path: string) {
    const friendlyLabels: Record<string, string> = {
      entity_id: "Entity",
      entity_type_id: "Entity type",
      source_entity_id: "Source entity",
      target_entity_id: "Target entity",
      is_deleted: "Deletion status",
    };
    if (friendlyLabels[path]) return friendlyLabels[path];
    const label = path.replace(/^attributes\./, "").replace(/_/g, " ");
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  function proposalEntityAttributesFromForm(data: FormData, entityTypeId: string) {
    const entityType = entityTypes.find(type => type.id === entityTypeId);
    const attributes: Record<string, unknown> = {};
    Object.keys(entityType?.field_schema ?? {}).forEach(key => {
      if (key !== "name" && key !== "summary") attributes[key] = String(data.get(`attribute.${key}`) || "");
    });
    return attributes;
  }

  function proposalEntityTypeId(proposal: EntityProposal) {
    return String(readSnapshotPath(proposal.resolved_snapshot ?? proposal.proposed_snapshot, "entity_type_id") || entityTypes[0]?.id || "");
  }

  function proposalAttributeFields(proposal: EntityProposal) {
    const entityType = entityTypes.find(type => type.id === proposalEntityTypeId(proposal));
    return Object.entries(entityType?.field_schema ?? {})
      .filter(([key]) => key !== "name" && key !== "summary")
      .sort(([, first], [, second]) => first.display_order - second.display_order);
  }

  function canEditOwnPendingProposal(proposal: EntityProposal) {
    return mode === "editor" && proposal.status === "pending" && proposal.target_type !== "image";
  }

  function proposalFieldComparison(proposal: EntityProposal, field: string) {
    const comparisonSnapshot = proposal.status === "resolved" && proposal.current_snapshot
      ? proposal.current_snapshot
      : proposal.base_snapshot;
    const before = readSnapshotPath(comparisonSnapshot, field);
    const after = readSnapshotPath(proposal.resolved_snapshot ?? proposal.proposed_snapshot, field);
    return {
      before,
      after,
      keptCurrent: proposal.status === "resolved" && JSON.stringify(before ?? "") === JSON.stringify(after ?? ""),
    };
  }

  function proposalFieldChangeSummary(proposal: EntityProposal, field: string) {
    const { before, after, keptCurrent } = proposalFieldComparison(proposal, field);
    const beforeText = formatProposalValue(before, field);
    const afterText = formatProposalValue(after, field);
    const targetName = proposal.target_name ?? proposal.entity_name ?? proposal.relationship_label ?? "this item";
    if (proposal.action_type === "create") {
      if (proposal.target_type === "relationship") {
        const source = formatProposalValue(readSnapshotPath(proposal.proposed_snapshot, "source_entity_id"), "source_entity_id");
        const target = formatProposalValue(readSnapshotPath(proposal.proposed_snapshot, "target_entity_id"), "target_entity_id");
        const label = formatProposalValue(readSnapshotPath(proposal.proposed_snapshot, "label"), "label");
        return field === "label"
          ? `Create relationship "${label}" from ${source} to ${target}.`
          : `Set ${proposalFieldLabel(field).toLowerCase()} to ${afterText}.`;
      }
      return field === "name"
        ? `Create entity "${afterText}".`
        : `Set ${proposalFieldLabel(field).toLowerCase()} to ${afterText}.`;
    }
    if (proposal.action_type === "delete") {
      return `Request to remove ${proposal.target_type} "${targetName}".`;
    }
    if (keptCurrent) return `Keep ${proposalFieldLabel(field).toLowerCase()} as ${afterText}.`;
    if (beforeText === "empty") return `Add ${proposalFieldLabel(field).toLowerCase()}: ${afterText}.`;
    if (afterText === "empty") return `Remove ${proposalFieldLabel(field).toLowerCase()} "${beforeText}".`;
    return `Change ${proposalFieldLabel(field).toLowerCase()} from ${beforeText} to ${afterText}.`;
  }

  function proposalFieldChangeDetail(proposal: EntityProposal, field: string) {
    const { before, after, keptCurrent } = proposalFieldComparison(proposal, field);
    const label = proposalFieldLabel(field);
    const afterText = formatProposalValue(after, field);
    if (keptCurrent) return `${label}: ${afterText} (kept current)`;
    return `${label}: ${formatProposalValue(before, field)} → ${afterText}`;
  }

  function visibleProposalFields(proposal: EntityProposal) {
    if (proposal.action_type === "delete") return ["is_deleted"];
    if (proposal.action_type === "create" && proposal.target_type === "relationship") {
      return proposal.changed_fields.filter(field => field !== "is_deleted");
    }
    return proposal.changed_fields.filter(field => field !== "is_deleted");
  }

  function formatWorldVersionValue(value: unknown) {
    if (value === undefined || value === null || value === "") return "empty";
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  }

  function worldVersionFieldLabel(path?: string | null) {
    if (!path) return "Object";
    if (path.startsWith("attributes.")) return path.replace("attributes.", "");
    return path.replace(/_/g, " ");
  }

  function worldVersionLevelLabel(level: WorldVersion["change_level"]) {
    const labels: Record<WorldVersion["change_level"], string> = {
      structure: "World baseline",
      object: "Object added/removed",
      field: "Object edit",
      rollback: "Rollback",
    };
    return labels[level];
  }

  function worldVersionLevelDescription(level: WorldVersion["change_level"]) {
    const labels: Record<WorldVersion["change_level"], string> = {
      structure: "World-level baseline or schema change. Version major number changes.",
      object: "Entity or relationship added/removed. Version middle number changes.",
      field: "Entity or relationship content edited. Version patch number changes.",
      rollback: "Whole world restored to an earlier snapshot and recorded as a new version.",
    };
    return labels[level];
  }

  function worldVersionChangeSummary(change: WorldVersionChange) {
    if (change.action_type === "rollback") return `Restored ${change.target_type} "${change.target_name}" from an earlier object version.`;
    if (change.action_type === "create") return `Created ${change.target_type} "${change.target_name}".`;
    if (change.action_type === "delete") return `Deleted ${change.target_type} "${change.target_name}".`;
    if (change.field_path) {
      const before = formatWorldVersionValue(readSnapshotPath(change.before_snapshot ?? {}, change.field_path));
      const after = formatWorldVersionValue(readSnapshotPath(change.after_snapshot ?? {}, change.field_path));
      return `Changed ${worldVersionFieldLabel(change.field_path)} from ${before} to ${after}.`;
    }
    return `Updated ${change.target_type} "${change.target_name}".`;
  }

  // The object as the author saw it, so the title names what is changing rather than its result.
  function proposalSubjectSnapshot(proposal: EntityProposal) {
    return proposal.action_type === "create" || !Object.keys(proposal.base_snapshot).length
      ? proposal.proposed_snapshot
      : proposal.base_snapshot;
  }

  function proposalRelationshipEnds(proposal: EntityProposal) {
    const snapshot = proposalSubjectSnapshot(proposal);
    return {
      source: entityNames.get(String(snapshot.source_entity_id ?? "")) ?? "Unknown entity",
      label: String(snapshot.label || proposal.relationship_label || proposal.target_name || "Relationship"),
      target: entityNames.get(String(snapshot.target_entity_id ?? "")) ?? "Unknown entity",
    };
  }

  function proposalSubjectRows(proposal: EntityProposal): Array<[string, string]> {
    const targetName = proposal.target_name ?? proposal.entity_name ?? "Unknown";
    if (proposal.target_type === "relationship") {
      const { source, label, target } = proposalRelationshipEnds(proposal);
      return [["Source", source], ["Relationship", label], ["Target", target]];
    }
    if (proposal.target_type === "image") return [["Target", targetName]];
    const typeName = entityTypeNames.get(String(proposalSubjectSnapshot(proposal).entity_type_id ?? ""));
    return typeName ? [["Entity", targetName], ["Entity type", typeName]] : [["Entity", targetName]];
  }

  function proposalTitle(proposal: EntityProposal) {
    if (proposal.target_type === "relationship") {
      const { source, label, target } = proposalRelationshipEnds(proposal);
      return `${proposal.action_type} ${source} → ${label} → ${target}`;
    }
    const targetName = proposal.target_name ?? proposal.entity_name ?? proposal.relationship_label ?? "Change";
    return `${proposal.action_type} ${targetName}`;
  }

  function formatEntityDate(value?: string) {
    if (!value) return "Recently";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Recently" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
  }

  return (
    <div className="world-workspace">
      {proposalToast && <WorkspaceToast message={proposalToast.message} type={proposalToast.type} onDismiss={() => setProposalToast(null)}/>}
      <AppTopBar unreadNotificationCount={unreadNotificationCount} onSetActiveView={onSetActiveView} />
      <header className="world-workspace-header">
        <div className="world-heading">
          <button className="world-back-button" type="button" onClick={onBackToWorlds}>
            <ArrowLeft size={15} aria-hidden="true" />
            {backLabel}
          </button>
          <div className="world-heading-copy">
            <div className="world-title-row">
            <h1>{world.name}</h1>
            <span className={`world-header-visibility ${world.visibility}`}>
              {isWorldPublic(world.visibility) ? <Globe2 size={13}/> : <Lock size={13}/>}
              {formatVisibility(world.visibility)}
            </span>
            </div>
          </div>
        </div>

      </header>

      <nav className="world-tab-nav">
        {visibleTabs.map(tab => {
          const Icon = tab.icon;
          return (
            <button key={tab.id} type="button" className={activeTab === tab.id ? "active" : ""} onClick={() => setActiveTab(tab.id)}>
              <Icon size={16}/><span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <main className="world-tab-content">
        {activeTab === "overview" && (
          <section className="world-overview-page">
            <div className="world-overview-heading">
              <div className="world-overview-heading-main">
                <p className="world-overview-description">{world.description || "No world description has been added yet."}</p>
                <div className="view-switcher">
                  <button type="button" className={overviewMode === "graph" ? "active" : ""} onClick={() => setOverviewMode("graph")}><Network size={15}/>Graph</button>
                  <button type="button" className={overviewMode === "list" ? "active" : ""} onClick={() => setOverviewMode("list")}><List size={15}/>List</button>
                </div>
              </div>
            </div>

            <div className="world-overview-layout">
              <section className="world-overview-graph-area">
                {overviewMode === "graph" ? (
                  <Suspense fallback={<div className="world-graph-loading">Loading knowledge graph…</div>}>
                    <KnowledgeGraphPanel
                      api={api}
                      data={worldGraph ?? undefined}
                      entityId={selectedGraphNode?.id}
                      relationshipId={selectedGraphEdge?.id}
                      onEdgeSelect={edge => setSelectedGraphEdge(edge)}
                      onNodeSelect={selectGraphNode}
                      worldId={world.id}
                      variant="preview"
                    />
                  </Suspense>
                ) : (
                  <div className="world-graph-list" aria-label="Knowledge graph entities">
                    {(worldGraph?.nodes ?? []).map(node => (
                      <button
                        key={node.id}
                        type="button"
                        className={selectedGraphNode?.id === node.id ? "active" : ""}
                        onClick={() => { selectGraphNode(node); setSelectedGraphEdge(null); }}
                      >
                        <span
                          className="world-graph-list-dot"
                          style={{ backgroundColor: getEntityTypeColor(node.entity_type_name, node.color) }}
                        />
                        <span><strong>{node.name}</strong><small>{node.entity_type_name}</small></span>
                        <small>{(worldGraph?.edges ?? []).filter(edge => edge.source_entity_id === node.id || edge.target_entity_id === node.id).length} links</small>
                      </button>
                    ))}
                  </div>
                )}
                <div className="world-graph-actions">
                  {canEditContent && (
                    <button className="world-primary-outline" type="button" onClick={() => { setActiveTab("entities"); openNewEntityEditor(); }}>
                      <Plus size={16}/>New Entity
                    </button>
                  )}
                  <button className="world-primary-outline" type="button" onClick={() => onOpenFullGraph(canEditContent)}>
                    <Network size={16}/>Open full graph →
                  </button>
                </div>
              </section>

              <aside className={`world-entity-inspector${selectedGraphNode || selectedGraphEdge ? " open" : ""}`}>
                {selectedGraphEdge ? (
                  <>
                    <div className="world-entity-inspector-heading">
                      <div>
                        <span>Relationship</span>
                        <h2>{selectedGraphEdge.label}</h2>
                      </div>
                      <button type="button" onClick={() => setSelectedGraphEdge(null)} aria-label="Close relationship details"><X size={18}/></button>
                    </div>
                    <RelationshipThumbnail
                      sourceName={entityNames.get(selectedGraphEdge.source_entity_id) ?? "Unknown source"}
                      sourceColor={entityColors.get(selectedGraphEdge.source_entity_id) ?? "#64748b"}
                      targetName={entityNames.get(selectedGraphEdge.target_entity_id) ?? "Unknown target"}
                      targetColor={entityColors.get(selectedGraphEdge.target_entity_id) ?? "#64748b"}
                      label={selectedGraphEdge.label}
                      isReciprocal={Boolean(findReciprocalEdge(selectedGraphEdge, worldGraph?.edges ?? []))}
                    />
                    <dl className="relationship-meta world-graph-relationship-meta">
                      <div><dt>Source</dt><dd>{entityNames.get(selectedGraphEdge.source_entity_id) ?? "Unknown source"}</dd></div>
                      <div><dt>Target</dt><dd>{entityNames.get(selectedGraphEdge.target_entity_id) ?? "Unknown target"}</dd></div>
                      <div><dt>Reciprocal</dt><dd>{findReciprocalEdge(selectedGraphEdge, worldGraph?.edges ?? []) ? "Yes · reverse edge detected" : "No"}</dd></div>
                      <div><dt>Status</dt><dd>Live</dd></div>
                    </dl>
                    <section className="world-entity-description">
                      <h3>Description</h3>
                      <p>{selectedGraphEdge.description || "No description has been added yet."}</p>
                    </section>
                  </>
                ) : selectedGraphNode && selectedGraphEntity ? (
                  <EntityDetailCard
                    binaryApi={binaryApi}
                    activeTab={entityDetailTab}
                    canRollback={world.role === "editor" ? "proposal" : canUseOwnerFeatures ? "direct" : false}
                    canEdit={canEditContent}
                    entity={selectedGraphEntity}
                    entityNames={entityNames}
                    entityType={selectedGraphEntityType}
                    isLoading={entityDetailLoading}
                    isSubmitting={isSubmitting}
                    message={entityDetailMessage}
                    onClose={() => selectGraphNode(null)}
                    onDownloadResource={resource => void downloadResource(resource)}
                    onDuplicate={() => void duplicateSelectedGraphEntity()}
                    onEdit={openSelectedGraphEntityEditor}
                    onPreviewResource={setPreviewResourceId}
                    onRemove={() => void removeSelectedGraphEntity()}
                    onRollbackVersion={setEntityRollbackTarget}
                    onTabSelect={setEntityDetailTab}
                    previewResource={previewResource}
                    previewResourceId={previewResourceId}
                    relationships={entityDetailRelationships}
                    resources={entityResources}
                    resourceUrls={resourceUrls}
                    versions={entityVersions}
                  />
                ) : (
                  <div className="world-entity-inspector-empty">
                    <Network size={30}/><h2>Select an entity or relationship</h2><p>Choose a graph node, connection, or list item to inspect its details.</p>
                  </div>
                )}
              </aside>
            </div>
          </section>
        )}

        {activeTab === "entities" && (
          <section className="entities-page">
            <div className="world-section-heading">
              <div><h2>Entities</h2><p>Create, search, and maintain the entities stored in this world.</p></div>
              {canEditContent && <div className="entity-heading-actions">
                {canManageEntityTypes && <button className="world-primary-outline" type="button" onClick={() => { closeEntityPanel(); setEntityPanelMode("new-type"); }}><Plus size={16}/>New Type</button>}
                <button className="world-primary-button" type="button" onClick={openNewEntityEditor}><Plus size={16}/>New Entity</button>
              </div>}
            </div>

            {entityPanelMode === "new-type" ? (
              <form className="entity-type-builder" onSubmit={handleCreateEntityType}>
                <div className="entity-type-builder-heading">
                  <div><span>Custom entity type</span><h3>Create a New Type</h3><p>Custom types contain Name and Summary fields. Choose a colour for their nodes in the knowledge graph.</p></div>
                  <button type="button" onClick={closeEntityPanel} aria-label="Close new type panel"><X size={18}/></button>
                </div>
                <div className="entity-type-builder-grid">
                  <section className="entity-type-builder-fields">
                    <label>Type name *<input name="name" placeholder="e.g. Artefact" maxLength={100} required autoFocus /></label>
                    <fieldset>
                      <legend>Display colour</legend>
                      <div className="entity-colour-presets">
                        {CUSTOM_COLOR_PALETTE.map(colour => (
                          <button key={colour} type="button" className={customTypeColor === colour ? "active" : ""} style={{ backgroundColor: colour }} onClick={() => setCustomTypeColor(colour)} aria-label={`Use colour ${colour}`} />
                        ))}
                        <label className="entity-custom-colour">Custom<input type="color" value={customTypeColor} onChange={event => setCustomTypeColor(event.target.value)} /></label>
                      </div>
                    </fieldset>
                  </section>
                </div>
                {customTypeMessage && <p className="entity-type-success" role="status">{customTypeMessage}</p>}
                <div className="entity-type-builder-actions"><button type="button" className="world-primary-outline" onClick={closeEntityPanel}>Cancel</button><button type="submit" className="world-primary-button">Create Type</button></div>
              </form>
            ) : (
            <div className="entity-management-layout">
              <section className="entity-list-panel" aria-label="Entity list">
                <label className="entity-search-box"><Search size={17}/><input type="search" aria-label="Search entities by name" value={entitySearch} onChange={e => setEntitySearch(e.target.value)} placeholder="Search entities by name..."/></label>
                <div className="entity-list-filters">
                  <label>Type<select aria-label="Type" value={entityTypeFilter} onChange={event => setEntityTypeFilter(event.target.value)}><option value="">All types</option>{orderedEntityTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
                  <label>Sort entities<select aria-label="Sort entities" value={entitySort} onChange={event => setEntitySort(event.target.value)}><option value="updated">Recently updated</option><option value="name-asc">Name A–Z</option><option value="name-desc">Name Z–A</option></select></label>
                  {(entitySearch || entityTypeFilter) && <button type="button" className="world-primary-outline" onClick={() => { setEntitySearch(""); setEntityTypeFilter(""); }}>Clear filters</button>}
                </div>
                <div className="entity-table">
                  <div className="entity-table-head"><span>Name</span><span>Type</span><span>Updated</span></div>
                  {isLoading ? (
                    <div className="world-empty-state"><List size={30}/><h3>Loading entities...</h3></div>
                  ) : filteredEntities.length ? filteredEntities.map(entity => {
                    const entityType = entityTypes.find(type => type.id === entity.entity_type_id);
                    return (
                      <button className={`entity-table-row${selectedEntityId === entity.id ? " active" : ""}`} key={entity.id} type="button" onClick={() => openEntityDetail(entity)}>
                        <strong>{entity.name}</strong>
                        <span className="entity-type-cell"><i style={{ backgroundColor: entityType?.color }}/>{entityType?.name ?? "Unknown"}</span>
                        <time>{formatEntityDate(entity.updated_at)}</time>
                      </button>
                    );
                  }) : (
                    <div className="world-empty-state"><List size={30}/><h3>No entities found</h3><p>{entitySearch || entityTypeFilter ? "No entities match your search and type filter." : "This world does not have any entities yet."}</p></div>
                  )}
                </div>
              </section>

              {(entityPanelMode === "closed" || (entityPanelMode === "detail" && !selectedEntity)) && (
                <aside className="entity-detail-panel entity-detail-placeholder">
                  <Users size={34} aria-hidden="true" />
                  <h3>No entity selected</h3>
                  <p>Pick an entity from the list to see its profile, attributes, and relationships here.</p>
                </aside>
              )}

              {entityPanelMode === "detail" && selectedEntity && <aside className="entity-detail-panel">
                <EntityDetailCard
                  binaryApi={binaryApi}
                  activeTab={entityDetailTab}
                  canRollback={world.role === "editor" ? "proposal" : canUseOwnerFeatures ? "direct" : false}
                  canEdit={canEditContent}
                  entity={selectedEntity}
                  entityNames={entityNames}
                  entityType={selectedEntityType}
                  isLoading={entityDetailLoading}
                  isSubmitting={isSubmitting}
                  message={entityDetailMessage}
                  onClose={closeEntityPanel}
                  onDownloadResource={resource => void downloadResource(resource)}
                  onDuplicate={() => void duplicateSelectedEntity()}
                  onEdit={() => openEntityEditor(selectedEntity)}
                  onPreviewResource={setPreviewResourceId}
                  onRemove={() => void removeSelectedEntity()}
                  onRollbackVersion={setEntityRollbackTarget}
                  onTabSelect={setEntityDetailTab}
                  previewResource={previewResource}
                  previewResourceId={previewResourceId}
                  relationships={entityDetailRelationships}
                  resources={entityResources}
                  resourceUrls={resourceUrls}
                  versions={entityVersions}
                />
              </aside>}

              {(entityPanelMode === "create" || entityPanelMode === "edit") && <aside className="entity-editor-panel">
                <div className="entity-editor-heading">
                  <div><span>{entityPanelMode === "edit" ? "Edit Entity" : "Create New Entity"}</span><h3>{selectedEntity?.name || "Add to this world"}</h3></div>
                  <div className="entity-editor-heading-actions">{entityPanelMode === "edit" && canEditContent && <button type="button" className="entity-delete-button" disabled={isSubmitting} onClick={() => void removeSelectedEntity()} aria-label="Delete entity"><Trash2 size={16}/></button>}<button type="button" disabled={isSubmitting} onClick={() => entityPanelMode === "edit" && selectedEntity ? openEntityDetail(selectedEntity) : closeEntityPanel()} aria-label="Close entity editor"><X size={18}/></button></div>
                </div>

                <form key={`${entityPanelMode}-${selectedEntity?.id ?? "new"}-${selectedEntityTypeId}`} className="entity-editor-form" onSubmit={handleEntitySubmit}>
                  <section className="entity-type-step">
                    <h4><span>1</span>Select Entity Type</h4>
                    <label>Entity Type
                      <select name="entity_type_id" value={selectedEntityTypeId} onChange={event => setSelectedEntityTypeId(event.target.value)} disabled={!canEditContent || isSubmitting} required>
                        {orderedEntityTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
                      </select>
                    </label>
                    <p>Different entity types have different free-text attributes.</p>
                    <div className="entity-type-legend">
                      {orderedEntityTypes.map(type => (
                        <button key={type.id} type="button" className={selectedEntityTypeId === type.id ? "active" : ""} onClick={() => setSelectedEntityTypeId(type.id)} disabled={!canEditContent || isSubmitting}>
                          <i style={{ backgroundColor: type.color }}/><span>{type.name}</span>
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="entity-attributes-step">
                    <h4><span>2</span>Attributes</h4>
                    <div className="entity-core-fields">
                      <label className="entity-name-field">Name *
                        <input name="name" defaultValue={selectedEntity?.name ?? ""} placeholder={selectedEntityType?.field_schema.name?.options?.placeholder ?? "Enter name"} disabled={!canEditContent || isSubmitting} required />
                      </label>
                      {selectedAttributeFields.map(([key, field]) => (
                        <label key={key}>{field.display_name}{field.required ? " *" : ""}
                          <input name={`attribute.${key}`} defaultValue={String(selectedEntity?.attributes[key] ?? "")} placeholder={field.options?.placeholder} disabled={!canEditContent || isSubmitting} required={field.required} />
                        </label>
                      ))}
                      <label className="entity-summary-field">Summary
                        <textarea name="summary" defaultValue={selectedEntity?.summary ?? ""} placeholder={selectedEntityType?.field_schema.summary?.options?.placeholder ?? "Brief summary"} disabled={!canEditContent || isSubmitting} />
                      </label>
                    </div>
                    <h4 className="entity-image-heading"><span>3</span>Image</h4>
                    <label className={`entity-image-dropzone${imageDragActive ? " active" : ""}`} onDragOver={event => { event.preventDefault(); if (!isSubmitting) setImageDragActive(true); }} onDragLeave={() => setImageDragActive(false)} onDrop={handleImageDrop}>
                      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={isSubmitting} onChange={event => { chooseEntityImage(event.target.files?.[0]); event.target.value = ""; }}/>
                      {(pendingImageUrl || (profileResource && resourceUrls[profileResource.id])) ? <img src={pendingImageUrl || resourceUrls[profileResource!.id]} alt="Selected entity profile"/> : <Upload size={24}/>}
                      <span><strong>{pendingImage ? pendingImage.name : "Drag and drop an image here, or click to upload"}</strong><small>PNG, JPG, WebP up to 20 MB · Crop before saving</small></span>
                    </label>
                    {(pendingImage || (profileResource && resourceUrls[profileResource.id])) && <button type="button" disabled={isSubmitting}
                      onClick={() => {
                        setEntityCropName(pendingImage?.name ?? "profile.jpg");
                        setEntityCropSource(pendingImage ?? resourceUrls[profileResource!.id]);
                      }}>Adjust profile crop</button>}
                    {entityDetailMessage && <p className="entity-detail-message" role="alert">{entityDetailMessage}</p>}
                    {canEditContent && (
                      <div className="entity-editor-actions">
                        <button type="button" className="world-primary-outline" disabled={isSubmitting} onClick={() => entityPanelMode === "edit" && selectedEntity ? openEntityDetail(selectedEntity) : closeEntityPanel()}>Cancel</button>
                        <button className="world-primary-button" type="submit" disabled={isSubmitting}>{isSubmitting ? "Working..." : world.role === "editor" ? "Submit Proposal" : entityPanelMode === "edit" ? "Save Changes" : "Create Entity"}</button>
                      </div>
                    )}
                  </section>
                </form>
              </aside>}
            </div>
            )}
          </section>
        )}

        {activeTab === "relationships" && (
          <section className="relationships-page">
            <div className="world-section-heading">
              <div><h2>Manage Relationships</h2><p>Connect entities and maintain how they relate within this world.</p></div>
              {canEditContent && (showRelationshipForm
                ? <button className="world-primary-outline" type="button" onClick={closeRelationshipEditor}>Cancel</button>
                : <button className="world-primary-button" type="button" onClick={() => { setEditingRelationship(null); setShowRelationshipForm(true); }}><Plus size={16}/>New Relationship</button>)}
            </div>

            {relationshipMessage && <p className="relationship-message" role="alert">{relationshipMessage}</p>}
            <div className="relationships-layout">
              <div className="relationships-list-panel">
                <label className="relationship-search"><Search size={17}/><input type="search" aria-label="Search by entity name or relationship label" value={relationshipSearch} onChange={event => setRelationshipSearch(event.target.value)} placeholder="Search by entity name or relationship label..." /></label>
                <div className="entity-list-filters">
                  <label>Relationship label<select aria-label="Filter relationship label" value={relationshipLabelFilter} onChange={event => setRelationshipLabelFilter(event.target.value)}><option value="">All labels</option>{relationshipLabels.map(label => <option key={label} value={label.toLocaleLowerCase()}>{label}</option>)}</select></label>
                  <label>Sort relationships<select aria-label="Sort relationships" value={relationshipSort} onChange={event => setRelationshipSort(event.target.value)}><option value="updated">Recently updated</option><option value="label-asc">Label A–Z</option><option value="label-desc">Label Z–A</option></select></label>
                  {(relationshipSearch || relationshipLabelFilter) && <button type="button" className="world-primary-outline" onClick={() => { setRelationshipSearch(""); setRelationshipLabelFilter(""); }}>Clear filters</button>}
                </div>
                <div className="relationship-table">
                  <div className="relationship-table-head"><span>Source Entity</span><span>Relationship Label</span><span>Target Entity</span><span>Updated</span></div>
                  {isRelationshipLoading && !relationships.length ? <div className="world-empty-state"><Network size={30}/><h3>Loading relationships...</h3></div> : filteredRelationships.length ? filteredRelationships.map(relationship => (
                    <button key={relationship.id} type="button" className={`relationship-table-row${selectedRelationship?.id === relationship.id ? " active" : ""}`} onClick={() => { setSelectedRelationship(relationship); setRelationshipDetailTab("overview"); setRelationshipVersions([]); }}>
                      <span>{entityNames.get(relationship.source_entity_id) ?? "Unknown entity"}</span><strong>{relationship.label}</strong><span>{entityNames.get(relationship.target_entity_id) ?? "Unknown entity"}</span><time>{formatEntityDate(relationship.updated_at)}</time>
                    </button>
                  )) : <div className="world-empty-state"><Network size={30}/><h3>No relationships found</h3><p>{relationshipSearch || relationshipLabelFilter ? "No relationships match your search and label filter." : "Create the first relationship between two entities."}</p></div>}
                </div>
              </div>

              <aside className={`relationship-inspector${selectedRelationship && !showRelationshipForm ? " relationship-inspector--content" : ""}${showRelationshipForm ? " relationship-editor-panel" : ""}`}>
                {showRelationshipForm && canEditContent ? <>
                  <div className="relationship-inspector-heading">
                    <div><span>{editingRelationship ? "Edit relationship" : "Create relationship"}</span><h2>{editingRelationship ? "Update this connection" : "Connect two entities"}</h2></div>
                    <button type="button" aria-label="Cancel relationship editing" onClick={closeRelationshipEditor}><X size={18}/></button>
                  </div>
                  <form key={editingRelationship?.id ?? "new-relationship"} className="relationship-form" onSubmit={handleRelationshipSubmit}>
                    <label><span>Source entity</span><select name="source_entity_id" defaultValue={editingRelationship?.source_entity_id ?? ""} required><option value="">Select source entity</option>{entities.map(entity => <option key={entity.id} value={entity.id}>{entity.name}</option>)}</select></label>
                    <div className="relationship-direction-cue"><span>Source</span><div><small>relationship label</small><ArrowRight size={28}/></div><span>Target</span></div>
                    <RelationshipLabelField defaultValue={editingRelationship?.label} existingLabels={relationships.map(item => item.label)} />
                    <label><span>Target entity</span><select name="target_entity_id" defaultValue={editingRelationship?.target_entity_id ?? ""} required><option value="">Select target entity</option>{entities.map(entity => <option key={entity.id} value={entity.id}>{entity.name}</option>)}</select></label>
                    <label className="relationship-description-field"><span>Description</span><textarea name="description" defaultValue={editingRelationship?.description} placeholder="Describe this relationship..." /></label>
                    <div className="relationship-editor-actions"><button className="world-primary-outline" type="button" onClick={closeRelationshipEditor}>Cancel</button><button className="world-primary-button" type="submit" disabled={isRelationshipLoading}>{world.role === "editor" ? "Submit Proposal" : editingRelationship ? "Save Changes" : "Create Relationship"}</button></div>
                  </form>
                </> : selectedRelationship ? <>
                  <div className="relationship-inspector-heading"><div><span>Relationship</span><h2>{entityNames.get(selectedRelationship.source_entity_id)} <ArrowRight size={20}/> {entityNames.get(selectedRelationship.target_entity_id)}</h2></div><button type="button" aria-label="Close relationship details" onClick={() => setSelectedRelationship(null)}><X size={18}/></button></div>
                  <div className="relationship-inspector-body">
                    <RelationshipThumbnail
                      sourceName={entityNames.get(selectedRelationship.source_entity_id) ?? "Unknown source"}
                      sourceColor={entityColors.get(selectedRelationship.source_entity_id) ?? "#64748b"}
                      targetName={entityNames.get(selectedRelationship.target_entity_id) ?? "Unknown target"}
                      targetColor={entityColors.get(selectedRelationship.target_entity_id) ?? "#64748b"}
                      label={selectedRelationship.label}
                      isReciprocal={Boolean(findReciprocalEdge(selectedRelationship, relationships))}
                    />
                    <dl className="relationship-meta">
                      <div><dt>Direction</dt><dd>Source → Target</dd></div>
                      <div><dt>Label</dt><dd>{selectedRelationship.label}</dd></div>
                      <div><dt>Reciprocal</dt><dd>{findReciprocalEdge(selectedRelationship, relationships) ? "Yes · reverse edge detected" : "No"}</dd></div>
                      <div><dt>Created</dt><dd>{formatRelationshipDate(selectedRelationship.created_at)}</dd></div>
                      <div><dt>Updated</dt><dd>{formatRelationshipDate(selectedRelationship.updated_at)}</dd></div>
                      <div><dt>Version</dt><dd>{selectedRelationship.current_version}</dd></div>
                    </dl>
                    <div className="relationship-inspector-tabs">
                      <button type="button" className={relationshipDetailTab === "overview" ? "active" : ""} onClick={() => setRelationshipDetailTab("overview")}>Overview</button>
                      <button type="button" className={relationshipDetailTab === "history" ? "active" : ""} onClick={() => void openRelationshipHistory()}>Version History</button>
                    </div>
                    {relationshipDetailTab === "overview" ? (
                      <section className="relationship-description"><h3>Description</h3><p>{selectedRelationship.description || "No description has been added yet."}</p></section>
                    ) : (
                      <section className="relationship-version-history object-history">
                        {isRelationshipLoading && !relationshipVersions.length ? <p>Loading version history...</p> : relationshipVersions.length ? <div className="object-history-layout">
                          <div className="object-history-list">
                            {relationshipVersions.map(version => <button key={version.id} type="button" className={selectedRelationshipVersion?.id === version.id ? "active" : ""} onClick={() => setSelectedRelationshipVersionId(version.id)}><strong>Version {version.version_no}</strong><span>{version.action_type}{version.rollback_target_version_id ? " · restored from an earlier version" : ""}</span><small>{formatVersionDate(version.saved_at)} by {version.saved_by_name}</small></button>)}
                          </div>
                          {selectedRelationshipVersion && <div className="object-version-compare">
                            <header><div><span>Compare versions</span><h5>Version {selectedRelationshipVersion.version_no}</h5></div><GitBranch size={19}/></header>
                            <label className="version-compare-select"><span>Compare from</span><select value={relationshipCompareVersionId} onChange={event => setRelationshipCompareVersionId(event.target.value)}><option value="current">Current relationship</option>{relationshipVersions.filter(version => version.id !== selectedRelationshipVersion.id).map(version => <option key={version.id} value={version.id}>Version {version.version_no}</option>)}</select></label>
                            {relationshipVersionChanges.length ? <div className="object-version-diffs">{relationshipVersionChanges.map(change => { const before = relationshipVersionValue(change.field, change.current); const after = relationshipVersionValue(change.field, change.selected); return <article key={change.field}><strong>{change.field.replace(/_id$/, "").replace(/_/g, " ")}</strong><div><span>{relationshipCompareVersion ? `Version ${relationshipCompareVersion.version_no}` : "Current"}</span><InlineTextDiff before={before} after={after} side="before"/></div><ArrowRight size={15}/><div><span>Version {selectedRelationshipVersion.version_no}</span><InlineTextDiff before={before} after={after} side="after"/></div></article>; })}</div> : <p className="object-version-match">These versions match.</p>}
                            {canEditContent && selectedRelationshipVersion.version_no !== selectedRelationship.current_version && <button type="button" className="object-rollback-button" onClick={() => setRelationshipRollbackTarget(selectedRelationshipVersion)}>{world.role === "editor" ? "Propose rollback of this relationship" : "Roll back only this relationship"}</button>}
                          </div>}
                        </div> : <p>No saved versions are available.</p>}
                      </section>
                    )}
                  </div>
                  {canEditContent && <div className="relationship-actions"><button type="button" onClick={() => { setEditingRelationship(selectedRelationship); setShowRelationshipForm(true); setRelationshipMessage(""); }}>Edit</button><button type="button" onClick={() => void handleDuplicateRelationship()}>Duplicate</button><button type="button" className="danger" onClick={() => void handleRemoveRelationship()}>Remove</button></div>}
                </> : <div className="world-entity-inspector-empty"><Network size={30}/><h2>Select a relationship</h2><p>Choose a relationship from the list to inspect its details.</p></div>}
              </aside>
            </div>
          </section>
        )}

        {activeTab === "assistant" && (
          <WorldAssistantPanel
            key={`${world.id}:${mode}`}
            token={token}
            world={world}
            existingRelationshipLabels={relationships.map(item => item.label)}
            readOnly={!canEditContent}
            onWorldUpdated={onWorldUpdated}
            onImageSaved={() => {
              invalidateWorldGraphCache(world.id);
              onRefresh();
              if (selectedEntityId) void loadEntityDetail(selectedEntityId);
            }}
            onSaved={() => {
              invalidateWorldGraphCache(world.id);
              onRefresh();
              void loadRelationships(true);
            }}
            onOpenRequests={() => setActiveTab("requests")}
          />
        )}

        {activeTab === "forum" && (
          <ForumPanel api={api} worldId={world.id} canCreateThreads canViewPrivateThreads={world.role !== "viewer"} isGuest={isGuest} onRequireRegistration={onRequireRegistration}/>
        )}

        {activeTab === "requests" && (
          <section>
            <div className="world-section-heading"><div><h2>Pull Requests</h2><p>Review proposed entity and relationship changes with field-level conflict checks.</p></div><button type="button" className="world-primary-outline" onClick={() => void loadProposals()}>Refresh</button></div>
            <div className="request-tabs">
              {(["pending", "approved", "rejected", "all"] as ProposalFilter[]).map(filter => (
                <button key={filter} className={proposalFilter === filter ? "active" : ""} type="button" onClick={() => setProposalFilter(filter)}>
                  {filter === "approved" ? "Merged" : filter === "rejected" ? "Declined" : filter === "all" ? "All Pull Requests" : "Pending"}
                </button>
              ))}
            </div>
            {proposalMessage && <p className="relationship-message" role="alert">{proposalMessage}</p>}
            <div className="requests-review-layout">
              <div className="request-table">
                <div className={`request-table-head${proposalFilter === "pending" ? "" : " no-conflict-column"}`}><span>Title</span><span>Author</span><span>Requested</span>{proposalFilter === "pending" && <span>Conflicts</span>}</div>
                {isProposalLoading && !proposals.length ? <div className="world-empty-state"><GitPullRequest size={34}/><h3>Loading pull requests...</h3></div> : visibleProposals.length ? visibleProposals.map(proposal => {
                  const hasConflicts = proposal.status === "conflict" || proposal.conflicting_fields.length > 0;
                  return <div key={proposal.id} className="request-table-entry">
                    <button type="button" className={`request-table-row${proposalFilter === "pending" ? "" : " no-conflict-column"}${selectedProposal?.id === proposal.id ? " active" : ""}`} onClick={() => { setSelectedProposalId(proposal.id); setEditingProposalId(null); }}>
                      <span>{proposal.target_type} · {proposalTitle(proposal)}</span>
                      <span>{proposal.submitted_by_name}</span>
                      <time>{formatRelationshipDate(proposal.submitted_at)}</time>
                      {proposalFilter === "pending" && <strong className={`request-conflict-status ${hasConflicts ? "has-conflicts" : "no-conflicts"}`} title={hasConflicts ? `Conflicting fields: ${proposal.conflicting_fields.map(proposalFieldLabel).join(", ")}` : "No field conflicts detected"}>
                        <span aria-hidden="true"/>{hasConflicts ? "Has conflicts" : "No conflicts"}
                      </strong>}
                    </button>
                  </div>;
                }) : <div className="world-empty-state"><GitPullRequest size={34}/><h3>No pull requests</h3><p>{proposalFilter === "pending" ? "Pending and conflicted proposals will appear here." : "No proposals match this filter."}</p></div>}
              </div>

              <aside className="request-detail-panel">
                {selectedProposal ? <>
                  <div className="relationship-inspector-heading">
                    <div><span>{selectedProposal.target_type} · {selectedProposal.status}</span><h2>{proposalTitle(selectedProposal)}</h2></div>
                    <button type="button" aria-label="Clear selected proposal" onClick={() => { setSelectedProposalId(null); setEditingProposalId(null); }}><X size={18}/></button>
                  </div>
                  <dl className="relationship-meta">
                    {proposalSubjectRows(selectedProposal).map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}
                    <div><dt>Author</dt><dd>{selectedProposal.submitted_by_name}</dd></div>
                    <div><dt>Base Version</dt><dd>{selectedProposal.base_version_no ?? "New"}</dd></div>
                    <div><dt>Action</dt><dd>{selectedProposal.action_type}</dd></div>
                    <div><dt>Changed Fields</dt><dd>{visibleProposalFields(selectedProposal).length}</dd></div>
                    <div><dt>Status</dt><dd>{selectedProposal.status}</dd></div>
                  </dl>
                  {selectedProposal.conflicting_fields.length > 0 && <div className="relationship-message" role="alert">Conflict on {selectedProposal.conflicting_fields.map(proposalFieldLabel).join(", ")}</div>}
                  {selectedProposal.target_type === "image" && Boolean(selectedProposal.proposed_snapshot.image_url) && <ImagePreview token={token} draft={{
                    id: selectedProposal.id, target_name: selectedProposal.target_name ?? selectedProposal.entity_name,
                    image_url: String(selectedProposal.proposed_snapshot.image_url ?? ""),
                    aspect_ratio: selectedProposal.proposed_snapshot.aspect_ratio as ImageRatio,
                  }} />}
                  <section className="proposal-change-list">
                    <h4>Field changes</h4>
                    {visibleProposalFields(selectedProposal).map(field => (
                      <article key={field} className={selectedProposal.conflicting_fields.includes(field) ? "proposal-conflict-row" : ""}>
                        <strong>{proposalFieldChangeSummary(selectedProposal, field)}</strong>
                        <span>{proposalFieldChangeDetail(selectedProposal, field)}</span>
                      </article>
                    ))}
                  </section>
                  {editingProposalId === selectedProposal.id && canEditOwnPendingProposal(selectedProposal) && selectedProposal.action_type !== "delete" && (
                    selectedProposal.target_type === "relationship" ? (
                      <form className="proposal-edit-form" onSubmit={event => void handleProposalEditSubmit(event, selectedProposal)}>
                        <label><span>Source entity</span><select name="source_entity_id" defaultValue={String(readSnapshotPath(selectedProposal.proposed_snapshot, "source_entity_id"))} required><option value="">Select source entity</option>{entities.map(entity => <option key={entity.id} value={entity.id}>{entity.name}</option>)}</select></label>
                        <RelationshipLabelField key={selectedProposal.id} defaultValue={String(readSnapshotPath(selectedProposal.proposed_snapshot, "label"))} existingLabels={relationships.map(item => item.label)} />
                        <label><span>Target entity</span><select name="target_entity_id" defaultValue={String(readSnapshotPath(selectedProposal.proposed_snapshot, "target_entity_id"))} required><option value="">Select target entity</option>{entities.map(entity => <option key={entity.id} value={entity.id}>{entity.name}</option>)}</select></label>
                        <label className="proposal-edit-wide"><span>Description</span><textarea name="description" defaultValue={String(readSnapshotPath(selectedProposal.proposed_snapshot, "description"))} /></label>
                        <div className="proposal-edit-actions"><button type="button" className="world-primary-outline" disabled={isProposalLoading} onClick={() => setEditingProposalId(null)}>Cancel</button><button type="submit" className="world-primary-button" disabled={isProposalLoading}>Save changes</button></div>
                      </form>
                    ) : (
                      <form className="proposal-edit-form" onSubmit={event => void handleProposalEditSubmit(event, selectedProposal)}>
                        <label><span>Entity type</span><select name="entity_type_id" defaultValue={proposalEntityTypeId(selectedProposal)} required>{entityTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
                        <label><span>Name</span><input name="name" defaultValue={String(readSnapshotPath(selectedProposal.proposed_snapshot, "name"))} required /></label>
                        {proposalAttributeFields(selectedProposal).map(([key, field]) => (
                          <label key={key}><span>{field.display_name}</span><input name={`attribute.${key}`} defaultValue={String(readSnapshotPath(selectedProposal.proposed_snapshot, `attributes.${key}`))} required={field.required} /></label>
                        ))}
                        <label className="proposal-edit-wide"><span>Summary</span><textarea name="summary" defaultValue={String(readSnapshotPath(selectedProposal.proposed_snapshot, "summary"))} /></label>
                        <div className="proposal-edit-actions"><button type="button" className="world-primary-outline" disabled={isProposalLoading} onClick={() => setEditingProposalId(null)}>Cancel</button><button type="submit" className="world-primary-button" disabled={isProposalLoading}>Save changes</button></div>
                      </form>
                    )
                  )}
                  {mode === "editor" && editingProposalId !== selectedProposal.id && (
                    <div className="proposal-editor-panel">
                      <strong>{selectedProposal.status}</strong>
                      {canEditOwnPendingProposal(selectedProposal) && selectedProposal.action_type !== "delete"
                        ? <button type="button" className="world-primary-outline" onClick={() => setEditingProposalId(selectedProposal.id)}>Edit request</button>
                        : selectedProposal.target_type !== "image" && <span>{selectedProposal.status === "pending" ? "Delete requests are ready for owner review." : "Reviewed requests are locked."}</span>}
                    </div>
                  )}
                  {canUseOwnerFeatures && isResolvingSelectedProposal && selectedProposal.current_snapshot && <section className="proposal-resolution-panel proposal-merge-workspace">
                    <div className="proposal-merge-heading">
                      <div><span>Three-way merge</span><h4>Resolve {selectedProposal.conflicting_fields.length} conflict{selectedProposal.conflicting_fields.length === 1 ? "" : "s"}</h4><p>Compare the shared base with the current world and this proposal. Choose a final value for every field.</p></div>
                      <div><button type="button" onClick={() => setAllConflictValues(selectedProposal, "current")}>Use all current</button><button type="button" onClick={() => setAllConflictValues(selectedProposal, "proposal")}>Use all proposal</button></div>
                    </div>
                    {selectedProposal.conflicting_fields.map(field => (
                      <article key={field} className="proposal-merge-conflict">
                        <header><strong>{proposalFieldLabel(field)}</strong><span>Conflict</span></header>
                        <div className="proposal-merge-base"><span>Base · version {selectedProposal.base_version_no}</span><p>{formatProposalValue(readSnapshotPath(selectedProposal.base_snapshot, field), field)}</p></div>
                        <div className="proposal-merge-sides">
                          <button type="button" className={`proposal-merge-side current${conflictValueSelected(field, readSnapshotPath(selectedProposal.current_snapshot ?? {}, field)) ? " selected" : ""}`} onClick={() => setResolutionValues(current => ({ ...current, [field]: readSnapshotPath(selectedProposal.current_snapshot ?? {}, field) }))}>
                            <span>Current world</span><InlineTextDiff before={formatProposalValue(readSnapshotPath(selectedProposal.current_snapshot ?? {}, field), field)} after={formatProposalValue(readSnapshotPath(selectedProposal.proposed_snapshot, field), field)} side="before"/><small>Use current</small>
                          </button>
                          <button type="button" className={`proposal-merge-side proposed${conflictValueSelected(field, readSnapshotPath(selectedProposal.proposed_snapshot, field)) ? " selected" : ""}`} onClick={() => setResolutionValues(current => ({ ...current, [field]: readSnapshotPath(selectedProposal.proposed_snapshot, field) }))}>
                            <span>This proposal</span><InlineTextDiff before={formatProposalValue(readSnapshotPath(selectedProposal.current_snapshot ?? {}, field), field)} after={formatProposalValue(readSnapshotPath(selectedProposal.proposed_snapshot, field), field)} side="after"/><small>Use proposal</small>
                          </button>
                        </div>
                        {isEditableConflictField(field) && <label className="proposal-merge-custom"><span>Or edit the merged value</span><input aria-label={`Merged ${proposalFieldLabel(field)}`} value={String(resolutionValues[field] ?? "")} onChange={event => setResolutionValues(current => ({ ...current, [field]: event.target.value }))} /></label>}
                      </article>
                    ))}
                    <button type="button" className="world-primary-button proposal-save-resolution" disabled={isProposalLoading} onClick={() => void handleResolveProposal(selectedProposal)}>Save resolution</button>
                  </section>}
                  {selectedProposal.status === "resolved" && <div className="proposal-editor-panel"><strong>Resolved</strong><span>Resolved against object version {selectedProposal.resolved_against_version_no ?? "current"}. Approval will check the latest version once more before merging.</span></div>}
                  {canUseOwnerFeatures && (selectedProposal.status === "pending" || selectedProposal.status === "conflict" || selectedProposal.status === "resolved") && <div className="relationship-actions">
                    {selectedProposalNeedsResolution
                      ? !isResolvingSelectedProposal && <button type="button" className="world-primary-button" disabled={isProposalLoading} onClick={() => setResolvingProposalId(selectedProposal.id)}>Resolve Conflict</button>
                      : selectedProposal.status !== "conflict" && <button type="button" className="world-primary-button" disabled={isProposalLoading} onClick={() => void handleReviewProposal(selectedProposal, "approved")}>Approve</button>}
                    <button type="button" className="danger" disabled={isProposalLoading} onClick={() => void handleReviewProposal(selectedProposal, "rejected")}>Reject</button>
                  </div>}
                </> : <div className="world-entity-inspector-empty"><GitPullRequest size={30}/><h2>Select a pull request</h2><p>Choose a proposal from the list to review its field changes.</p></div>}
              </aside>
            </div>
          </section>
        )}

        {activeTab === "versions" && (
          <section className="world-versions-page">
            <div className="world-section-heading">
              <div><h2>World Activity</h2><p>A read-only audit timeline across the world. Rollbacks now live in each entity or relationship's Version History.</p></div>
              <button type="button" className="world-primary-outline" onClick={() => void loadWorldVersions()}><GitBranch size={16}/>Refresh</button>
            </div>
            {worldVersionMessage && <p className="relationship-message" role="alert">{worldVersionMessage}</p>}
            {canUseOwnerFeatures && (deletedEntities.length > 0 || deletedRelationships.length > 0) && (
              <section className="deleted-object-recovery" aria-labelledby="deleted-object-recovery-title">
                <header>
                  <div><span>Recovery</span><h3 id="deleted-object-recovery-title">Deleted objects</h3></div>
                  <p>Restore an object from its last active snapshot. Restoration creates a new version instead of rewriting history. Restore deleted entities before restoring relationships that connect them.</p>
                </header>
                <div className="deleted-object-recovery-list">
                  {deletedEntities.map(entity => (
                    <article key={entity.id}>
                      <div><span>Entity</span><strong>{entity.name}</strong><small>Deleted at object version {entity.current_version}</small></div>
                      <button type="button" disabled={isWorldVersionLoading} onClick={() => void restoreDeletedEntity(entity)}><RotateCcw size={15}/>Restore</button>
                    </article>
                  ))}
                  {deletedRelationships.map(relationship => (
                    <article key={relationship.id}>
                      <div><span>Relationship</span><strong>{relationship.label}</strong><small>Deleted at object version {relationship.current_version}</small></div>
                      <button type="button" disabled={isWorldVersionLoading} onClick={() => void restoreDeletedRelationship(relationship)}><RotateCcw size={15}/>Restore</button>
                    </article>
                  ))}
                </div>
              </section>
            )}
            <div className="world-versions-layout">
              <div className="world-version-timeline">
                {isWorldVersionLoading && !worldVersions.length ? (
                  <div className="world-empty-state"><GitBranch size={34}/><h3>Loading versions...</h3></div>
                ) : worldVersions.length ? worldVersions.map(version => (
                  <button
                    key={version.id}
                    type="button"
                    className={`world-version-row${selectedWorldVersion?.id === version.id ? " active" : ""}`}
                    onClick={() => setSelectedWorldVersionId(version.id)}
                  >
                    <strong>{version.version_label}</strong>
                    <span>{version.title}</span>
                    <small>{version.submitted_by_name} · {formatVersionDate(version.committed_at)}</small>
                    <em title={worldVersionLevelDescription(version.change_level)}>{worldVersionLevelLabel(version.change_level)}</em>
                  </button>
                )) : (
                  <div className="world-empty-state"><GitBranch size={34}/><h3>No versions yet</h3><p>World commits will appear here after approved or direct changes.</p></div>
                )}
              </div>

              <aside className="world-version-detail">
                {selectedWorldVersion ? (
                  <>
                    <div className="relationship-inspector-heading">
                      <div><span>{worldVersionLevelLabel(selectedWorldVersion.change_level)} · {selectedWorldVersion.commit_source}</span><h2>Version {selectedWorldVersion.version_label}</h2></div>
                    </div>
                    <dl className="relationship-meta">
                      <div><dt>Submitted by</dt><dd>{selectedWorldVersion.submitted_by_name}</dd></div>
                      <div><dt>Approved by</dt><dd>{selectedWorldVersion.approved_by_name}</dd></div>
                      <div><dt>Committed</dt><dd>{formatVersionDate(selectedWorldVersion.committed_at)}</dd></div>
                      <div><dt>Version rule</dt><dd>{worldVersionLevelDescription(selectedWorldVersion.change_level)}</dd></div>
                      <div><dt>Changes</dt><dd>{selectedWorldVersion.changes.length}</dd></div>
                    </dl>
                    <section className="world-version-change-list">
                      {selectedWorldVersion.changes.map(change => (
                        <article key={change.id}>
                          <header><strong>{change.target_name}</strong><span>{change.target_type} · {change.action_type}</span></header>
                          <p>{worldVersionChangeSummary(change)}</p>
                          {change.field_path && (
                            <div>
                              <span>{worldVersionFieldLabel(change.field_path)}</span>
                              <code>{formatWorldVersionValue(readSnapshotPath(change.before_snapshot ?? {}, change.field_path))}</code>
                              <ArrowRight size={15}/>
                              <code>{formatWorldVersionValue(readSnapshotPath(change.after_snapshot ?? {}, change.field_path))}</code>
                            </div>
                          )}
                          {(change.target_type === "entity" || change.target_type === "relationship") && (
                            <button type="button" className="world-version-history-link" onClick={() => void openWorldChangeHistory(change)}>
                              {Boolean(change.after_snapshot?.is_deleted) ? "Open recovery" : "View object history"}<ArrowRight size={14}/>
                            </button>
                          )}
                        </article>
                      ))}
                    </section>
                  </>
                ) : (
                  <div className="world-entity-inspector-empty"><GitBranch size={30}/><h2>Select a version</h2><p>Choose a world version to inspect its author, approval time, and changes.</p></div>
                )}
              </aside>
            </div>
          </section>
        )}

        {activeTab === "settings" && (
          <section>
            <div className="world-section-heading"><div><h2>World Settings</h2><p>Review the current world information and access settings.</p></div></div>
            <div className="settings-card">
              {world.role === "owner" ? (
                <form className="settings-field" onSubmit={saveWorldName}>
                  <label><span>World Name</span><input value={worldName} required maxLength={255} disabled={isSavingWorldName} onChange={event => setWorldName(event.target.value)}/></label>
                  <button type="submit" className="world-primary-outline" disabled={isSavingWorldName || !worldName.trim() || worldName.trim() === world.name}>{isSavingWorldName ? "Saving..." : "Save name"}</button>
                  {worldNameMessage && <p className="settings-help" role="status">{worldNameMessage}</p>}
                </form>
              ) : (
                <label><span>World Name</span><input value={world.name} readOnly/><small className="settings-help">Only the world owner can change the name.</small></label>
              )}
              <WorldCoverSettings
                api={api}
                world={world}
                canEdit={world.role === "owner"}
                onWorldUpdated={onWorldUpdated}
              />
              {world.role === "owner" ? (
                <form className="settings-field" onSubmit={saveWorldDescription}>
                  <label><span>World Description</span><textarea value={worldDescription} maxLength={10000} onChange={(event) => setWorldDescription(event.target.value)}/></label>
                  <button type="submit" className="world-primary-outline" disabled={isSavingWorldDescription || worldDescription === world.description}>{isSavingWorldDescription ? "Saving..." : "Save description"}</button>
                  {worldSettingsMessage && <p className="settings-help" role="status">{worldSettingsMessage}</p>}
                </form>
              ) : (
                <label><span>World Description</span><textarea value={world.description} readOnly/><small className="settings-help">Only the world owner can change the description.</small></label>
              )}
              <div className="settings-field">
                <span>Visibility</span>
                <div className="visibility-option active">
                  {isWorldPublic(world.visibility) ? <Globe2 size={18}/> : <Lock size={18}/>}
                  <div><strong>{formatVisibility(world.visibility)}</strong><p>{isWorldPublic(world.visibility) ? "Anyone on the platform can view this world." : "Only invited collaborators can view this world."}</p></div>
                </div>
              </div>
              <div className="settings-field">
                <span>Collaboration</span>
                <div className="visibility-option active">
                  <Users size={18}/>
                  <div><strong>{isCollaborationEnabled(world.visibility) ? "Enabled" : "Disabled"}</strong><p>{isCollaborationEnabled(world.visibility) ? "Editors and co-owners can contribute." : "Collaborator invitations and contribution requests are closed."}</p></div>
                </div>
              </div>
              <div className="settings-field">
                <span>Collaborators & Access</span>
                <p className="settings-help">{world.role === "owner" ? "Manage roles, invitations, visibility and collaboration." : "Invite editors and manage editor/viewer roles. Owner-only settings remain locked."}</p>
                <button type="button" className="world-primary-outline" onClick={() => onOpenAccessSettings(world)}><Users size={16}/>Manage access</button>
              </div>
              {world.role === "owner" && (
                <div className="settings-field settings-danger-zone">
                  <span>Delete World</span>
                  <p>Permanently delete this world and all of its content. This action cannot be undone.</p>
                  <button type="button" disabled={isSubmitting} onClick={() => onDeleteWorld(world)}><Trash2 size={16}/>{isSubmitting ? "Deleting..." : "Delete World"}</button>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
      {entityCropSource && <ImageCropModal source={entityCropSource} title="Crop entity profile image"
        onCancel={() => setEntityCropSource(null)} onConfirm={image => {
          setPendingImage(new File([image], entityCropName, { type: image.type }));
          setEntityCropSource(null);
        }} />}
      {pendingRemoveRelationship && (
        <ConfirmDialog
          confirmLabel={world.role === "editor" ? "Submit request" : "Remove relationship"}
          isSubmitting={isRelationshipLoading}
          message={
            world.role === "editor"
              ? "We will send a relationship removal proposal to the owner for review. The relationship will stay unchanged until the owner approves it."
              : "This cannot be undone."
          }
          title={`Remove "${pendingRemoveRelationship.label}"?`}
          tone="danger"
          onCancel={() => setPendingRemoveRelationship(null)}
          onConfirm={() => void confirmRemoveRelationship()}
        />
      )}
      {entityRollbackTarget && selectedEntityId && (
        <ConfirmDialog
          confirmLabel={world.role === "editor" ? "Submit rollback proposal" : "Roll back entity"}
          isSubmitting={entityDetailLoading}
          message={world.role === "editor" ? `The owner will review a proposal to restore only this entity to version ${entityRollbackTarget.version_no}. Nothing changes until it is approved.` : `Only this entity will be restored to version ${entityRollbackTarget.version_no}. Other entities and relationships will not change, and the rollback will be saved as a new version.`}
          title={world.role === "editor" ? `Propose entity version ${entityRollbackTarget.version_no}?` : `Roll back to entity version ${entityRollbackTarget.version_no}?`}
          onCancel={() => setEntityRollbackTarget(null)}
          onConfirm={() => void confirmRollbackEntityVersion()}
        />
      )}
      {relationshipRollbackTarget && selectedRelationship && (
        <ConfirmDialog
          confirmLabel={world.role === "editor" ? "Submit rollback proposal" : "Roll back relationship"}
          isSubmitting={isRelationshipLoading}
          message={world.role === "editor" ? `The owner will review a proposal to restore only this relationship to version ${relationshipRollbackTarget.version_no}. Nothing changes until it is approved.` : `Only this relationship will be restored to version ${relationshipRollbackTarget.version_no}. No entities or other relationships will change, and the rollback will be saved as a new version.`}
          title={world.role === "editor" ? `Propose relationship version ${relationshipRollbackTarget.version_no}?` : `Roll back to relationship version ${relationshipRollbackTarget.version_no}?`}
          onCancel={() => setRelationshipRollbackTarget(null)}
          onConfirm={() => void confirmRollbackRelationshipVersion()}
        />
      )}
    </div>
  );
}
