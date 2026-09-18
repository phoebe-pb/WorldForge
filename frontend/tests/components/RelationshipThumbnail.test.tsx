import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RelationshipThumbnail } from "../../src/components/knowledge-graph/RelationshipThumbnail";

describe("RelationshipThumbnail", () => {
  it("builds an accessible label from source, label, and target", () => {
    render(
      <RelationshipThumbnail label="guards" sourceColor="#111" sourceName="Guard" targetColor="#222" targetName="Gate" />,
    );

    expect(screen.getByRole("img", { name: "Guard guards Gate" })).toBeInTheDocument();
    expect(screen.queryByText("Reciprocal")).not.toBeInTheDocument();
  });

  it("marks a reciprocal relationship in the label and badge", () => {
    render(
      <RelationshipThumbnail
        isReciprocal
        label="knows"
        sourceColor="#111"
        sourceName="A"
        targetColor="#222"
        targetName="B"
      />,
    );

    expect(screen.getByRole("img", { name: "A knows B, reciprocal relationship detected" })).toBeInTheDocument();
    expect(screen.getByText("Reciprocal")).toBeInTheDocument();
  });

  it("truncates a long label with an ellipsis", () => {
    render(
      <RelationshipThumbnail
        label="a very long relationship label that exceeds the limit"
        sourceColor="#111"
        sourceName="A"
        targetColor="#222"
        targetName="B"
      />,
    );

    expect(document.querySelector(".relationship-thumbnail-label")?.textContent).toMatch(/…$/);
  });
});
