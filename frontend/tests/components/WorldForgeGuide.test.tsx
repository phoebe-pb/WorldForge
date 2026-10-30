import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { WorldForgeGuide } from "../../src/components/WorldForgeGuide";

it("navigates all guide topics, invokes the matching destination and finishes", async () => {
  const onTry = vi.fn(), onClose = vi.fn();
  render(<WorldForgeGuide onClose={onClose} onTry={onTry}/>);
  expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
  const topics = ["create", "entities", "assistant", "collaboration", "forum", "proposals", "overview"];
  for (let i = 0; i < topics.length; i++) {
    expect(screen.getByRole("status")).toHaveTextContent(`Step ${i + 1} of 7`);
    await userEvent.click(document.querySelector<HTMLButtonElement>(".guide-try")!);
    expect(onTry).toHaveBeenLastCalledWith(topics[i]);
    if (i < topics.length - 1) await userEvent.click(screen.getByRole("button", { name: "Next" }));
  }
  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByRole("status")).toHaveTextContent("Step 6 of 7");
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await userEvent.click(screen.getByRole("button", { name: "Finish" }));
  expect(onClose).toHaveBeenCalledOnce();
});

it("traps keyboard focus, restores focus on close and closes only from the backdrop", () => {
  const trigger = document.createElement("button");
  document.body.append(trigger); trigger.focus();
  const close = vi.fn();
  const view = render(<WorldForgeGuide initialStep={1} onClose={close} onTry={vi.fn()}/>);
  const dialog = screen.getByRole("dialog");
  const first = screen.getByRole("button", { name: "Close guide" });
  const last = screen.getByRole("button", { name: "Next" });
  fireEvent.keyDown(dialog, { key: "Tab" }); expect(first).toHaveFocus();
  fireEvent.keyDown(first, { key: "Tab", shiftKey: true }); expect(last).toHaveFocus();
  fireEvent.keyDown(last, { key: "Tab" }); expect(first).toHaveFocus();
  fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true }); expect(last).toHaveFocus();
  fireEvent.mouseDown(dialog); expect(close).not.toHaveBeenCalled();
  fireEvent.keyDown(dialog, { key: "Escape" }); expect(close).toHaveBeenCalledTimes(1);
  fireEvent.click(first); expect(close).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "Skip / Close" })); expect(close).toHaveBeenCalledTimes(3);
  fireEvent.mouseDown(dialog.parentElement!); expect(close).toHaveBeenCalledTimes(4);
  view.unmount(); expect(trigger).toHaveFocus(); trigger.remove();
});
