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
  return (
    <>
      <header className="workspace-header compact-header">
        <div>
          <h1>Knowledge Graph</h1>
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
          fallbackData={worldName === "Wizarding World" ? WIZARDING_WORLD_GRAPH : undefined}
          worldId={worldId}
          variant="full"
        />
      )}
    </>
  );
}
