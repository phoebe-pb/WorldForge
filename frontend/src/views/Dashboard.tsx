import { BookOpen, Bot, GitBranch, Network } from "lucide-react";

import { View, World } from "../types";

type DashboardProps = {
  worlds: World[];
  ownedCount: number;
  editableCount: number;
  viewOnlyCount: number;
  onViewChange: (view: View) => void;
};

export function Dashboard({
  worlds,
  ownedCount,
  editableCount,
  viewOnlyCount,
  onViewChange,
}: DashboardProps) {
  return (
    <>
      <header>
        <h1>Project Dashboard</h1>
        <p>Start from world management, AI agent discussion, knowledge graph, or collaboration workflows.</p>
      </header>
      <section className="feature-grid">
        <button className="feature-tile" onClick={() => onViewChange("worlds")}>
          <BookOpen />
          <span>World Management</span>
          <small>Create worlds, search them, manage roles, and define entities.</small>
        </button>
        <button className="feature-tile" onClick={() => onViewChange("agent")}>
          <Bot />
          <span>Ask AI Agent</span>
          <small>Reserved for context-aware lore generation and chatbot support.</small>
        </button>
        <button className="feature-tile" onClick={() => onViewChange("graph")}>
          <Network />
          <span>Knowledge Graph</span>
          <small>Reserved for visualizing entity relationships and tree layers.</small>
        </button>
        <button className="feature-tile" onClick={() => onViewChange("collaboration")}>
          <GitBranch />
          <span>Review Contributions</span>
          <small>Reserved for approvals, locks, version rollback, and editor workflow.</small>
        </button>
      </section>
      <section className="summary-strip">
        <div><strong>{worlds.length}</strong><span>Total worlds</span></div>
        <div><strong>{ownedCount}</strong><span>Owned</span></div>
        <div><strong>{editableCount}</strong><span>Editable</span></div>
        <div><strong>{viewOnlyCount}</strong><span>View only</span></div>
      </section>
    </>
  );
}
