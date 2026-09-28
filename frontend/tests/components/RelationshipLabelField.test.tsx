import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { RelationshipLabelField } from "../../src/components/RelationshipLabelField";

describe("RelationshipLabelField", () => {
  it("submits predefined, existing and custom labels through the same form field", async () => {
    const user = userEvent.setup();
    const { container } = render(<form><RelationshipLabelField existingLabels={["protects", "protects"]} /></form>);
    const select = screen.getByRole("combobox", { name: "Relationship label" });
    const submittedLabels = () => new FormData(container.querySelector("form")!).getAll("label");
    await user.selectOptions(select, "friend of");
    expect(submittedLabels()).toEqual(["friend of"]);
    await user.selectOptions(select, "protects");
    expect(submittedLabels()).toEqual(["protects"]);
    expect(screen.getAllByRole("option", { name: "protects" })).toHaveLength(1);
    await user.selectOptions(select, screen.getByRole("option", { name: "Custom relationship…" }));
    await user.type(screen.getByLabelText("Custom relationship label"), "trades with");
    expect(submittedLabels()).toEqual(["trades with"]);
    await user.selectOptions(select, "member of");
    expect(submittedLabels()).toEqual(["member of"]);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("preserves an existing custom label while editing and rejects blank labels", async () => {
    const user = userEvent.setup();
    render(<form><RelationshipLabelField defaultValue="protects" /></form>);
    const input = screen.getByLabelText("Custom relationship label");
    expect(input).toHaveValue("protects");
    await user.clear(input);
    await user.type(input, "   ");
    expect(input).toBeInvalid();
    await user.clear(input);
    await user.type(input, "friend of");
    expect(input).toHaveValue("friend of");
    expect(input).toBeValid();
  });
});
