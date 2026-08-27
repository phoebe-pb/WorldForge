import { KnowledgeGraphPanel } from "../components/knowledge-graph";
import { WIZARDING_WORLD_GRAPH } from "../components/knowledge-graph/mockData";
import { ApiClient } from "../types";

type KnowledgeGraphProps = {
  api: ApiClient;
  canCreateRelationships: boolean;
  worldId?: string;
  worldName?: string;
};

export function KnowledgeGraph({ api, canCreateRelationships, worldId, worldName }: KnowledgeGraphProps) {
  // Keep the frontend demo self-contained for now. Set
  // VITE_KNOWLEDGE_GRAPH_DEMO=false when the API-backed graph is ready to use.
  const isDemoMode = import.meta.env.VITE_KNOWLEDGE_GRAPH_DEMO !== "false";
  const graphWorldId = isDemoMode ? WIZARDING_WORLD_GRAPH.world_id : worldId;

  return (
    <>
      <header className="workspace-header compact-header">
        <div>
          <div className="knowledge-graph-title-row">
            <h1>Knowledge Graph</h1>
            {isDemoMode && <span className="knowledge-graph-demo-badge">Demo data</span>}
          </div>
          <p>
            {isDemoMode
              ? "Explore a sample world by selecting, dragging, panning, and zooming its entities."
              : worldId
              ? `Explore the entities and directed relationships in ${worldName ?? "the selected world"}.`
              : "Select or create a world in World Management before opening its graph."}
          </p>
        </div>
      </header>
      {graphWorldId && (
        <KnowledgeGraphPanel
          api={isDemoMode ? undefined : api}
          canCreateRelationships={isDemoMode ? false : canCreateRelationships}
          data={isDemoMode ? WIZARDING_WORLD_GRAPH : undefined}
          worldId={graphWorldId}
          variant="full"
        />
      )}
    </>
  );
}
