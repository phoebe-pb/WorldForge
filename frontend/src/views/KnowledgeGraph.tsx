import { ArrowLeft } from "lucide-react";
import { KnowledgeGraphPanel } from "../components/knowledge-graph";
import { AppTopBar } from "../components/AppTopBar";
import { ApiClient, View } from "../types";

type KnowledgeGraphProps = {
  api: ApiClient;
  canCreateRelationships: boolean;
  worldId?: string;
  worldName?: string;
  onBack: () => void;
  backLabel?: string;
  unreadNotificationCount: number;
  onSetActiveView: (view: View) => void;
};

export function KnowledgeGraph({ api, canCreateRelationships, worldId, worldName, onBack, backLabel = "Back", unreadNotificationCount, onSetActiveView }: KnowledgeGraphProps) {
  return (
    <div className="knowledge-graph-page">
      <AppTopBar unreadNotificationCount={unreadNotificationCount} onSetActiveView={onSetActiveView} />
      <header className="workspace-header compact-header">
        <div>
          <button className="world-back-button" type="button" onClick={onBack}>
            <ArrowLeft size={15} aria-hidden="true" />
            {backLabel}
          </button>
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
    </div>
  );
}
