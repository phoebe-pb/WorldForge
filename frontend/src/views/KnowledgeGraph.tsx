import { KnowledgeGraphPanel } from "../components/knowledge-graph";

type KnowledgeGraphProps = {
  worldId: string;
  worldName?: string;
};

export function KnowledgeGraph({ worldId, worldName }: KnowledgeGraphProps) {
  return (
    <>
      <header className="workspace-header compact-header">
        <div>
          <h1>Knowledge Graph</h1>
          <p>
            Frontend prototype for {worldName ?? "the selected world"}. It currently uses isolated Wizarding World mock data.
          </p>
        </div>
      </header>
      <KnowledgeGraphPanel worldId={worldId} variant="full" />
    </>
  );
}
