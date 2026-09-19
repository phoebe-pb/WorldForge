import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Entity, EntityType } from "../../src/types";
import { EntityEditModal } from "../../src/components/EntityEditModal";

const predefinedType: EntityType = {
  id: "type-1",
  world_id: "w1",
  name: "Character",
  type_kind: "predefined",
  description: "",
  field_schema: {
    name: { display_name: "Name", data_type: "text", required: true, display_order: 0 },
    summary: { display_name: "Summary", data_type: "text", required: false, display_order: 1 },
    age: { display_name: "Age", data_type: "text", required: false, display_order: 2, options: { placeholder: "Enter age" } },
  },
  color: "#000000",
  display_size: 24,
};

const customType: EntityType = {
  ...predefinedType,
  id: "type-2",
  name: "Artifact",
  type_kind: "custom",
};

const entity: Entity = {
  id: "e1",
  world_id: "w1",
  entity_type_id: predefinedType.id,
  name: "Guard",
  summary: "Watches the gate.",
  body: "",
  attributes: { age: "26" },
  current_version: 3,
  created_by_name: "Alice",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

function renderModal(overrides: Partial<Parameters<typeof EntityEditModal>[0]> = {}) {
  const callbacks = {
    onClose: vi.fn(),
    onDelete: vi.fn(),
    onSubmit: vi.fn((e: React.FormEvent<HTMLFormElement>, _entity: Entity) => e.preventDefault()),
  };
  render(
    <EntityEditModal
      canEdit
      entity={entity}
      entityTypes={[predefinedType, customType]}
      isSubmitting={false}
      {...callbacks}
      {...overrides}
    />,
  );
  return callbacks;
}

describe("EntityEditModal", () => {
  it("shows editable fields, current values, and the entity's version", () => {
    renderModal();

    expect(screen.getByRole("heading", { name: "Edit entity" })).toBeInTheDocument();
    expect(screen.getByText("Version 3")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Guard");
    expect(screen.getByLabelText("Summary")).toHaveValue("Watches the gate.");
    expect(screen.getByLabelText("Age")).toHaveValue("26");
  });

  it("hides the attribute grid for a custom type", () => {
    renderModal({ entity: { ...entity, entity_type_id: customType.id } });

    expect(screen.queryByLabelText("Age")).not.toBeInTheDocument();
  });

  it("hides the attribute grid once the type is switched to a custom one", async () => {
    const user = userEvent.setup();
    renderModal();

    expect(screen.getByLabelText("Age")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Entity type"), customType.id);

    expect(screen.queryByLabelText("Age")).not.toBeInTheDocument();
  });

  it("read-only mode disables every field and hides delete/save", () => {
    renderModal({ canEdit: false });

    expect(screen.getByRole("heading", { name: "Entity details" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toBeDisabled();
    expect(screen.getByLabelText("Entity type")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Delete entity/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Save changes/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("disables inputs and shows a saving label while submitting", () => {
    renderModal({ isSubmitting: true });

    expect(screen.getByLabelText("Name")).toBeDisabled();
    expect(screen.getByRole("button", { name: /Saving.../ })).toBeDisabled();
  });

  it("calls onDelete with the entity", async () => {
    const user = userEvent.setup();
    const { onDelete } = renderModal();

    await user.click(screen.getByRole("button", { name: /Delete entity/ }));

    expect(onDelete).toHaveBeenCalledWith(entity);
  });

  it("calls onClose from the Close button, the X icon, and the backdrop", async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal();

    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "Close entity details" }));
    fireEvent.mouseDown(screen.getByRole("presentation"));

    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("does not close when a mousedown lands inside the dialog", () => {
    const { onClose } = renderModal();

    fireEvent.mouseDown(screen.getByRole("dialog"));

    expect(onClose).not.toHaveBeenCalled();
  });

  it("submits the form with the entity", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderModal();

    await user.click(screen.getByRole("button", { name: /Save changes/ }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][1]).toBe(entity);
  });
});
