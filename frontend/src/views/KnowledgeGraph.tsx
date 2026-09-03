import { KnowledgeGraphPanel } from "../components/knowledge-graph";
import { ApiClient } from "../types";

type KnowledgeGraphProps = {
  api: ApiClient;
  canCreateRelationships: boolean;
  worldId?: string;
  worldName?: string;
};

export function KnowledgeGraph({ api, canCreateRelationships, worldId, worldName }: KnowledgeGraphProps) {
  return (
    <>
      <header className="workspace-header compact-header">
        <div>
          <div className="knowledge-graph-title-row">
            <h1>Knowledge Graph</h1>
          </div>
          <p>
            {worldId
              ? `Explore the entities and directed relationships in ${worldName ?? "the selected world"}.`
              : "Select or create a world in World Management before opening its graph."}
          </p>
        </div>
      </header>
      {worldId && (
        <KnowledgeGraphPanel
          api={api}
          canCreateRelationships={canCreateRelationships}
          worldId={worldId}
          variant="full"
        />
      )}
    </>
  );
}
