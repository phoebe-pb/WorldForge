import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "../../src/components/ConfirmDialog";

describe("ConfirmDialog", () => {
  it("renders the title, message and confirm label", () => {
    render(
      <ConfirmDialog
        title="Delete world"
        message="This cannot be undone."
        confirmLabel="Delete"
        onCancel={() => {}}
        onConfirm={() => {}}
      />,
    );

    expect(screen.getByRole("dialog", { name: "Delete world" })).toBeInTheDocument();
    expect(screen.getByText("This cannot be undone.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("calls onConfirm when the confirm button is clicked", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog title="Delete world" message="Sure?" confirmLabel="Delete" onCancel={() => {}} onConfirm={onConfirm} />,
    );

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel from the cancel button, the close icon, and the backdrop", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog title="Delete world" message="Sure?" confirmLabel="Delete" onCancel={onCancel} onConfirm={() => {}} />,
    );

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Close confirmation" }));
    fireEvent.mouseDown(screen.getByRole("presentation"));

    expect(onCancel).toHaveBeenCalledTimes(3);
  });

  it("does not treat a click inside the dialog as a backdrop dismissal", () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog title="Delete world" message="Sure?" confirmLabel="Delete" onCancel={onCancel} onConfirm={() => {}} />,
    );

    fireEvent.mouseDown(screen.getByRole("dialog"));

    expect(onCancel).not.toHaveBeenCalled();
  });

  it("disables both actions and shows a working label while submitting", () => {
    render(
      <ConfirmDialog
        title="Delete world"
        message="Sure?"
        confirmLabel="Delete"
        isSubmitting
        onCancel={() => {}}
        onConfirm={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: "Working..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });

  it("applies the danger tone to the confirm button", () => {
    render(
      <ConfirmDialog
        title="Delete world"
        message="Sure?"
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => {}}
        onConfirm={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: "Delete" })).toHaveClass("danger-button");
  });

  it("falls back to the default cancel label when none is given", () => {
    render(<ConfirmDialog title="t" message="m" confirmLabel="Go" onCancel={() => {}} onConfirm={() => {}} />);

    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });
});
