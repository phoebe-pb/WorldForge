import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Entity, EntityResource, EntityType, EntityVersion, Relationship } from "../../src/types";
import { EntityDetailCard } from "../../src/components/EntityDetailCard";

const entityType: EntityType = {
  id: "type-1",
  world_id: "w1",
  name: "Character",
  type_kind: "predefined",
  description: "",
  field_schema: { age: { display_name: "Age", data_type: "text", required: false, display_order: 0 } },
  color: "#336699",
  display_size: 24,
};

const entity: Entity = {
  id: "e1",
  world_id: "w1",
  entity_type_id: entityType.id,
  name: "Guard",
  summary: "Watches the gate.",
  body: "",
  attributes: { age: "26" },
  current_version: 2,
  created_by_name: "Alice",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-02T00:00:00Z",
};

function renderCard(overrides: Partial<Parameters<typeof EntityDetailCard>[0]> = {}) {
  const callbacks = {
    onClose: vi.fn(),
    onDownloadResource: vi.fn(),
    onDuplicate: vi.fn(),
    onEdit: vi.fn(),
    onPreviewResource: vi.fn(),
    onRemove: vi.fn(),
    onRollbackVersion: vi.fn(),
    onTabSelect: vi.fn(),
  };
  render(
    <EntityDetailCard
      activeTab="overview"
      canEdit
      canRollback
      entity={entity}
      entityNames={new Map()}
      entityType={entityType}
      isLoading={false}
      isSubmitting={false}
      message=""
      previewResource={null}
      previewResourceId={null}
      relationships={[]}
      resources={[]}
      resourceUrls={{}}
      versions={[]}
      {...callbacks}
      {...overrides}
    />,
  );
  return callbacks;
}

describe("EntityDetailCard header and overview", () => {
  it("shows the entity's name, type, and metadata", () => {
    renderCard();

    expect(screen.getByRole("heading", { name: "Guard" })).toBeInTheDocument();
    expect(screen.getAllByText("Character").length).toBeGreaterThan(0);
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Watches the gate.")).toBeInTheDocument();
    expect(screen.getByText("Age")).toBeInTheDocument();
    expect(screen.getByText("26")).toBeInTheDocument();
  });

  it("falls back to a generic label and 'Unknown' when there is no entity type or creator", () => {
    renderCard({ entityType: undefined, entity: { ...entity, created_by_name: "" } });

    expect(screen.getAllByText("Entity").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Unknown")).toHaveLength(2); // type fallback + creator fallback
  });

  it("shows a placeholder summary when none was written", () => {
    renderCard({ entity: { ...entity, summary: "" } });

    expect(screen.getByText("No summary has been added yet.")).toBeInTheDocument();
  });

  it("shows known overview content while related details are loading", () => {
    renderCard({ isLoading: true });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText("Watches the gate.")).toBeInTheDocument();
  });

  it("shows a server message as an alert", () => {
    renderCard({ message: "Could not refresh this entity." });

    expect(screen.getByRole("alert")).toHaveTextContent("Could not refresh this entity.");
  });

  it("switches tabs and marks the active one", async () => {
    const user = userEvent.setup();
    const { onTabSelect } = renderCard();

    expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByRole("tab", { name: "Relationships" }));

    expect(onTabSelect).toHaveBeenCalledWith("relationships");
  });
});

describe("EntityDetailCard relationships tab", () => {
  const relationship: Relationship = {
    id: "r1",
    world_id: "w1",
    source_entity_id: entity.id,
    target_entity_id: "e2",
    label: "guards",
    description: "Since the founding.",
    current_version: 1,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };

  it("lists a relationship with the resolved name of the other entity", () => {
    renderCard({
      activeTab: "relationships",
      relationships: [relationship],
      entityNames: new Map([["e2", "The Gate"]]),
    });

    expect(screen.getByText("guards")).toBeInTheDocument();
    expect(screen.getByText("to The Gate")).toBeInTheDocument();
    expect(screen.getByText("Since the founding.")).toBeInTheDocument();
  });

  it("labels an incoming relationship as 'from'", () => {
    renderCard({
      activeTab: "relationships",
      relationships: [{ ...relationship, source_entity_id: "e2", target_entity_id: entity.id }],
      entityNames: new Map([["e2", "The Gate"]]),
    });

    expect(screen.getByText("from The Gate")).toBeInTheDocument();
  });

  it("shows an empty state with no relationships", () => {
    renderCard({ activeTab: "relationships", relationships: [] });

    expect(screen.getByText("No relationships connect to this entity yet.")).toBeInTheDocument();
  });
});

describe("EntityDetailCard history tab", () => {
  const version: EntityVersion = {
    id: "v1",
    entity_id: entity.id,
    version_no: 2,
    snapshot: { summary: "Earlier summary." },
    action_type: "update",
    commit_source: "direct",
    saved_by_name: "Bob",
    saved_at: "2026-01-02T00:00:00Z",
  };

  it("lists version history", () => {
    renderCard({ activeTab: "history", versions: [version] });

    expect(screen.getAllByText(/Version 2/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Bob/)).toBeInTheDocument();
    expect(screen.getByText("Earlier", { selector: ".diff-added" })).toBeInTheDocument();
  });

  it("compares an older version and requests an object-only rollback", async () => {
    const user = userEvent.setup();
    const olderVersion = { ...version, version_no: 1 };
    const { onRollbackVersion } = renderCard({ activeTab: "history", versions: [olderVersion] });

    expect(screen.getByText("Compare versions")).toBeInTheDocument();
    expect(screen.getAllByText("Current").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: /Roll back only this entity/ }));
    expect(onRollbackVersion).toHaveBeenCalledWith(olderVersion);
  });

  it("compares one saved version with another", async () => {
    const user = userEvent.setup();
    const older = { ...version, id: "v1", version_no: 1, snapshot: { summary: "Old tower" } };
    const newer = { ...version, id: "v2", version_no: 2, snapshot: { summary: "New tower" } };
    renderCard({ activeTab: "history", versions: [newer, older] });

    await user.selectOptions(screen.getByLabelText("Compare from"), "v1");
    expect(screen.getAllByText("Version 1").length).toBeGreaterThan(0);
    expect(screen.getByText("Old", { selector: ".diff-removed" })).toBeInTheDocument();
    expect(screen.getByText("New", { selector: ".diff-added" })).toBeInTheDocument();
  });

  it("does not offer rollback to viewers", () => {
    renderCard({ activeTab: "history", versions: [version], canRollback: false });
    expect(screen.queryByRole("button", { name: /Roll back only this entity/ })).not.toBeInTheDocument();
  });

  it("shows an empty state with no versions", () => {
    renderCard({ activeTab: "history", versions: [] });

    expect(screen.getByText("No saved versions are available.")).toBeInTheDocument();
  });
});

describe("EntityDetailCard resources tab", () => {
  const resource: EntityResource = {
    id: "res-1",
    entity_id: entity.id,
    resource_url: "/api/entities/e1/resources/res-1/content",
    title: "Portrait",
    is_profile_image: true,
    display_order: 0,
    created_at: "2026-01-01T00:00:00Z",
  };

  it("shows the resource count in the tab label", () => {
    renderCard({ resources: [resource] });

    expect(screen.getByRole("tab", { name: "Resource (1)" })).toBeInTheDocument();
  });

  it("shows an existing gallery image when no display image is marked", () => {
    renderCard({ resources: [{ ...resource, is_profile_image: false }], resourceUrls: { [resource.id]: "blob:existing-image" } });
    expect(screen.getByAltText(`${entity.name} profile`)).toHaveAttribute("src", "blob:existing-image");
  });

  it("prefers the marked display image over the gallery fallback", () => {
    const gallery = { ...resource, id: "gallery", is_profile_image: false };
    renderCard({ resources: [gallery, resource], resourceUrls: { gallery: "blob:gallery", [resource.id]: "blob:profile" } });
    expect(screen.getByAltText(`${entity.name} profile`)).toHaveAttribute("src", "blob:profile");
  });

  it("lists resources and previews the selected one", async () => {
    const user = userEvent.setup();
    const { onPreviewResource, onDownloadResource } = renderCard({
      activeTab: "resources",
      resources: [resource],
      previewResource: resource,
      previewResourceId: resource.id,
      resourceUrls: { [resource.id]: "blob:preview" },
    });

    expect(screen.getAllByAltText("Portrait")).toHaveLength(2); // grid thumbnail + preview
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(onDownloadResource).toHaveBeenCalledWith(resource);

    await user.click(screen.getByRole("button", { name: `Download ${resource.title}` }));
    expect(onDownloadResource).toHaveBeenCalledWith(resource);

    await user.click(within(screen.getByText("Portrait", { selector: "span" }).closest("button")!).getByRole("img"));
    expect(onPreviewResource).toHaveBeenCalledWith(resource.id);
  });

  it("shows an empty state with no resources", () => {
    renderCard({ activeTab: "resources", resources: [] });

    expect(screen.getByText(/No images have been uploaded/)).toBeInTheDocument();
  });
});

describe("EntityDetailCard editor actions", () => {
  it("hides edit/duplicate/remove for a viewer", () => {
    renderCard({ canEdit: false });

    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Duplicate/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  });

  it("calls the edit, duplicate, and remove callbacks", async () => {
    const user = userEvent.setup();
    const { onEdit, onDuplicate, onRemove, onClose } = renderCard();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: /Duplicate/ }));
    await user.click(screen.getByRole("button", { name: "Remove" }));
    await user.click(screen.getByRole("button", { name: "Close entity details" }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("disables the action buttons while submitting", () => {
    renderCard({ isSubmitting: true });

    expect(screen.getByRole("button", { name: "Edit" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Duplicate/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
  });
});

describe("EntityDetailCard version images and comparison", () => {
  const snapshot = { name: entity.name, summary: entity.summary, body: entity.body, entity_type_id: entity.entity_type_id, attributes: entity.attributes, display_image: null };
  const saved: EntityVersion = { id: "image-v1", entity_id: entity.id, version_no: 1, snapshot,
    action_type: "rollback", commit_source: "direct", saved_by_name: "Bob", saved_at: "2026-01-02T00:00:00Z", rollback_target_version_id: "old" };

  it("shows identical recorded fields and proposes rollback for an editor", async () => {
    const callbacks = renderCard({ activeTab: "history", versions: [saved], entity: { ...entity, display_image: null }, canRollback: "proposal" });
    expect(screen.getByText("No differences in recorded fields.")).toBeInTheDocument();
    expect(screen.getByText(/restored from an earlier version/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Propose rollback of this entity" }));
    expect(callbacks.onRollbackVersion).toHaveBeenCalledWith(saved);
  });

  it("selects saved versions and resets a comparison against the same version", async () => {
    renderCard({ activeTab: "history", versions: [saved, { ...saved, id: "v2", version_no: 2, snapshot: { ...snapshot, summary: "New" } }] });
    await userEvent.selectOptions(screen.getByLabelText("Compare from"), "v2");
    await userEvent.click(screen.getByRole("button", { name: /^Version 2rollback/ }));
    expect(screen.getByLabelText("Compare from")).toHaveValue("current");
  });

  it("loads historical and current images through authenticated binary API", async () => {
    const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:version-image");
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const binaryApi = vi.fn().mockResolvedValue(new Blob(["image"]));
    renderCard({ activeTab: "history", binaryApi, entity: { ...entity, display_image: "/current" },
      versions: [{ ...saved, snapshot: { ...snapshot, display_image: "/historical" } }] });
    expect(await screen.findByAltText("Guard version 1 image")).toHaveAttribute("src", "blob:version-image");
    expect(screen.getByAltText("Guard comparison image")).toHaveAttribute("src", "blob:version-image");
    expect(binaryApi).toHaveBeenCalledWith("/historical", { signal: expect.any(AbortSignal) });
    expect(create).toHaveBeenCalled();
    create.mockRestore(); revoke.mockRestore();
  });

  it("renders missing legacy images separately from an explicitly empty image", () => {
    renderCard({ activeTab: "history", entity: { ...entity, display_image: "/current" },
      versions: [{ ...saved, snapshot: { ...snapshot, display_image: undefined } }] });
    expect(screen.getByText("Not recorded in this version")).toBeInTheDocument();
  });

  it("does not display a failed image as a successful preview", async () => {
    const binaryApi = vi.fn().mockRejectedValue(new Error("Not found"));
    renderCard({ entity: { ...entity, display_image: "/missing" }, binaryApi });
    await waitFor(() => expect(binaryApi).toHaveBeenCalled());
    expect(screen.queryByAltText("Guard profile")).not.toBeInTheDocument();
  });

  it.each(["", "invalid-date"])("uses a safe date fallback for %s", updated_at => {
    renderCard({ entity: { ...entity, updated_at, attributes: { custom_field: 0 } } });
    expect(screen.getByText("Recently")).toBeInTheDocument();
    expect(screen.getByText("custom field")).toBeInTheDocument();
    expect(screen.getByText("0")).toBeInTheDocument();
  });

  it("shows loading history rather than stale saved versions", () => {
    renderCard({ activeTab: "history", isLoading: true, versions: [saved] });
    expect(screen.getByRole("status")).toHaveTextContent("Loading version history");
    expect(screen.queryByText("Compare versions")).not.toBeInTheDocument();
  });

  it("labels resources with filename and generic fallbacks when titles are absent", async () => {
    const resources = [{ id: "r1", entity_id: "e1", resource_url: "/file", title: "", original_filename: "portrait.png" },
      { id: "r2", entity_id: "e1", resource_url: "/other", title: "" }] as EntityResource[];
    const callbacks = renderCard({ activeTab: "resources", resources });
    await userEvent.click(screen.getByRole("button", { name: "Download portrait.png" }));
    expect(callbacks.onDownloadResource).toHaveBeenCalledWith(resources[0]);
    expect(screen.getByRole("button", { name: "Download image" })).toBeInTheDocument();
    expect(screen.getByText("Image")).toBeInTheDocument();
  });
});
