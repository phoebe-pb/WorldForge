import { BookOpen, Bot, GitBranch, Network } from "lucide-react";

import { View } from "../types";

type DashboardProps = {
  editableWorldCount: number;
  ownedWorldCount: number;
  totalWorldCount: number;
  viewOnlyWorldCount: number;
  onSetActiveView: (view: View) => void;
};

export function Dashboard({
  editableWorldCount,
  ownedWorldCount,
  totalWorldCount,
  viewOnlyWorldCount,
  onSetActiveView,
}: DashboardProps) {
  return (
    <>
      <header>
        <h1>Project Dashboard</h1>
        <p>Start from world management, AI agent discussion, knowledge graph, or collaboration workflows.</p>
      </header>
      <section className="feature-grid">
        <button className="feature-tile" onClick={() => onSetActiveView("worlds")}>
          <BookOpen />
          <span>World Management</span>
          <small>Create worlds, search them, manage roles, and define entities.</small>
        </button>
        <button className="feature-tile" onClick={() => onSetActiveView("agent")}>
          <Bot />
          <span>Ask AI Agent</span>
          <small>Reserved for context-aware lore generation and chatbot support.</small>
        </button>
        <button className="feature-tile" onClick={() => onSetActiveView("graph")}>
          <Network />
          <span>Knowledge Graph</span>
          <small>Reserved for visualizing entity relationships and tree layers.</small>
        </button>
        <button className="feature-tile" onClick={() => onSetActiveView("collaboration")}>
          <GitBranch />
          <span>Review Contributions</span>
          <small>Reserved for approvals, locks, version rollback, and editor workflow.</small>
        </button>
      </section>
      <section className="summary-strip">
        <div><strong>{totalWorldCount}</strong><span>Total worlds</span></div>
        <div><strong>{ownedWorldCount}</strong><span>Owned</span></div>
        <div><strong>{editableWorldCount}</strong><span>Editable</span></div>
        <div><strong>{viewOnlyWorldCount}</strong><span>View only</span></div>
      </section>
    </>
  );
}
