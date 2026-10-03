import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AuthPanel } from "../../src/components/AuthPanel";

function renderPanel(overrides: Partial<Parameters<typeof AuthPanel>[0]> = {}) {
  const callbacks = {
    onSubmit: vi.fn((event: React.FormEvent<HTMLFormElement>) => event.preventDefault()),
    onSwitchMode: vi.fn(),
    onResetLocalPassword: vi.fn(),
    onExploreWorlds: vi.fn(),
  };
  render(<AuthPanel isSubmitting={false} message="" mode="login" {...callbacks} {...overrides} />);
  return callbacks;
}

describe("AuthPanel", () => {
  it("shows login copy and hides register-only fields in login mode", () => {
    renderPanel({ mode: "login" });

    expect(screen.getByRole("heading", { name: "Welcome back!" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Display name")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Confirm password")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Login" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Login" })).toHaveAttribute("aria-selected", "true");
  });

  it("shows register copy and the extra fields in register mode", () => {
    renderPanel({ mode: "register" });

    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByLabelText("Display name")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm password")).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
    expect(screen.queryByText(/reset local password/i)).not.toBeInTheDocument();
  });

  it("switches mode from the tabs, the brand, and the header login link", async () => {
    const user = userEvent.setup();
    const { onSwitchMode } = renderPanel({ mode: "login" });

    await user.click(screen.getByRole("tab", { name: "Register" }));
    await user.click(screen.getByRole("img", { name: "WorldForge" }));
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(onSwitchMode).toHaveBeenNthCalledWith(1, "register");
    expect(onSwitchMode).toHaveBeenNthCalledWith(2, "login");
    expect(onSwitchMode).toHaveBeenNthCalledWith(3, "login");
  });

  it("enters guest exploration from the header", async () => {
    const user = userEvent.setup();
    const { onExploreWorlds } = renderPanel();

    await user.click(screen.getByRole("button", { name: "Explore Worlds" }));

    expect(onExploreWorlds).toHaveBeenCalledTimes(1);
  });

  it("toggles the password field's visibility", async () => {
    const user = userEvent.setup();
    renderPanel();

    const passwordField = screen.getByLabelText("Password") as HTMLInputElement;
    expect(passwordField.type).toBe("password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordField.type).toBe("text");

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(passwordField.type).toBe("password");
  });

  it("submits the form", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderPanel({ mode: "login" });

    await user.type(screen.getByLabelText("Email address"), "alice@test.com");
    await user.type(screen.getByLabelText("Password"), "Password123");
    await user.click(screen.getByRole("button", { name: "Login" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("disables the submit button and shows a working label while submitting", () => {
    renderPanel({ isSubmitting: true });

    expect(screen.getByRole("button", { name: "Working..." })).toBeDisabled();
  });

  it("calls onResetLocalPassword with the form element", async () => {
    const user = userEvent.setup();
    const { onResetLocalPassword } = renderPanel({ mode: "login" });

    await user.click(screen.getByRole("button", { name: "Reset local password" }));

    expect(onResetLocalPassword).toHaveBeenCalledTimes(1);
    expect(onResetLocalPassword.mock.calls[0][0]).toBeInstanceOf(HTMLFormElement);
  });

  it("shows a server message as an alert", () => {
    renderPanel({ message: "Invalid email or password." });

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email or password.");
  });
});
