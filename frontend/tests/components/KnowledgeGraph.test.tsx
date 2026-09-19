import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { KnowledgeGraph } from "../../src/views/KnowledgeGraph";

vi.mock("../../src/components/knowledge-graph", () => ({
  KnowledgeGraphPanel: (props: { worldId: string; canCreateRelationships: boolean; variant: string }) => (
    <div data-testid="graph-panel">
      Graph for {props.worldId} ({props.variant}) {props.canCreateRelationships ? "editable" : "read-only"}
    </div>
  ),
}));

const fakeApi = vi.fn();

describe("KnowledgeGraph", () => {
  it("prompts to select a world when none is open", () => {
    render(
      <KnowledgeGraph
        api={fakeApi}
        canCreateRelationships={false}
        onBack={vi.fn()}
        onSetActiveView={vi.fn()}
        unreadNotificationCount={0}
      />,
    );

    expect(screen.getByText(/Select or create a world in World Management/)).toBeInTheDocument();
    expect(screen.queryByTestId("graph-panel")).not.toBeInTheDocument();
  });

  it("shows the graph panel for the open world, scoped to its permissions", () => {
    render(
      <KnowledgeGraph
        api={fakeApi}
        canCreateRelationships
        worldId="w1"
        worldName="Elyria"
        onBack={vi.fn()}
        onSetActiveView={vi.fn()}
        unreadNotificationCount={0}
      />,
    );

    expect(screen.getByText(/Explore the entities and directed relationships in Elyria\./)).toBeInTheDocument();
    expect(screen.getByTestId("graph-panel")).toHaveTextContent("Graph for w1 (full) editable");
  });

  it("goes back using the provided label", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(
      <KnowledgeGraph
        api={fakeApi}
        canCreateRelationships={false}
        backLabel="Back to World"
        onBack={onBack}
        onSetActiveView={vi.fn()}
        unreadNotificationCount={0}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Back to World/ }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
