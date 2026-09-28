import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { UserSearchResult } from "../../src/types";
import { UserSearchCombobox } from "../../src/components/UserSearchCombobox";

const alice: UserSearchResult = { id: "1", email: "alice@test.com", display_name: "Alice" };
const bob: UserSearchResult = { id: "2", email: "bob@test.com", display_name: "Bob" };

function renderCombobox(overrides: Partial<Parameters<typeof UserSearchCombobox>[0]> = {}) {
  const onSelect = vi.fn();
  const searchUsers = vi.fn().mockResolvedValue([alice, bob]);
  render(
    <UserSearchCombobox
      excludedEmails={new Set()}
      placeholder="Search registered users"
      searchUsers={searchUsers}
      onSelect={onSelect}
      {...overrides}
    />,
  );
  return { onSelect, searchUsers };
}

describe("UserSearchCombobox", () => {
  it("shows a prompt before any query is typed", async () => {
    renderCombobox();
    // The field alone does not open the menu; only typing or the toggle does.
    await userEvent.setup().click(screen.getByRole("button", { name: "Show matching registered users" }));

    expect(await screen.findByText("Type a name or email to search")).toBeInTheDocument();
  });

  it("debounces the search and lists matching users", async () => {
    const user = userEvent.setup();
    const { searchUsers } = renderCombobox();

    await user.type(screen.getByRole("combobox"), "ali");

    expect(searchUsers).not.toHaveBeenCalled();
    await waitFor(() => expect(searchUsers).toHaveBeenCalledWith("ali"));
    expect(await screen.findByText("alice@test.com")).toBeInTheDocument();
    expect(screen.getByText("bob@test.com")).toBeInTheDocument();
  });

  it("hides candidates already in excludedEmails", async () => {
    const user = userEvent.setup();
    renderCombobox({ excludedEmails: new Set([bob.email]) });

    await user.type(screen.getByRole("combobox"), "a");

    expect(await screen.findByText("alice@test.com")).toBeInTheDocument();
    expect(screen.queryByText("bob@test.com")).not.toBeInTheDocument();
  });

  it("selects a user on click, clears the query, and closes the menu", async () => {
    const user = userEvent.setup();
    const { onSelect } = renderCombobox();

    await user.type(screen.getByRole("combobox"), "ali");
    await user.click(await screen.findByText("alice@test.com"));

    expect(onSelect).toHaveBeenCalledWith(alice.email);
    expect(screen.getByRole("combobox")).toHaveValue("");
    expect(screen.queryByText("alice@test.com")).not.toBeInTheDocument();
  });

  it("shows an explanatory badge for an auto-approved existing member", async () => {
    const user = userEvent.setup();
    renderCombobox({
      getCandidateBadge: (candidate) => candidate.id === alice.id ? {
        label: "Auto-approved",
        description: "Alice is already a viewer, so this role change applies immediately without an invitation.",
      } : null,
    });

    await user.type(screen.getByRole("combobox"), "ali");

    const option = await screen.findByRole("option", { name: /alice@test.com/i });
    const badge = within(option).getByText("Auto-approved");
    expect(badge).toBeInTheDocument();
    await user.hover(badge);
    expect(within(option).getByRole("tooltip")).toHaveTextContent("already a viewer");
    expect(within(screen.getByRole("option", { name: /bob@test.com/i })).queryByText("Auto-approved")).not.toBeInTheDocument();
  });

  it("shows a searching indicator while the request is in flight", async () => {
    const user = userEvent.setup();
    let resolveSearch: (users: UserSearchResult[]) => void = () => {};
    const searchUsers = vi.fn(
      () => new Promise<UserSearchResult[]>((resolve) => { resolveSearch = resolve; }),
    );
    renderCombobox({ searchUsers });

    await user.type(screen.getByRole("combobox"), "ali");
    await waitFor(() => expect(searchUsers).toHaveBeenCalled());

    expect(await screen.findByText("Searching...")).toBeInTheDocument();
    resolveSearch([alice]);
    await waitFor(() => expect(screen.queryByText("Searching...")).not.toBeInTheDocument());
  });

  it("reports no matches once a settled search comes back empty", async () => {
    const user = userEvent.setup();
    renderCombobox({ searchUsers: vi.fn().mockResolvedValue([]) });

    await user.type(screen.getByRole("combobox"), "zzz");

    expect(await screen.findByText("No matching registered users")).toBeInTheDocument();
  });

  it("ignores a stale response that resolves after a newer query started", async () => {
    const responses: Record<string, UserSearchResult[]> = {
      ali: [alice],
      bob: [bob],
    };
    const resolvers: Record<string, (users: UserSearchResult[]) => void> = {};
    const searchUsers = vi.fn(
      (query: string) => new Promise<UserSearchResult[]>((resolve) => { resolvers[query] = resolve; }),
    );
    const user = userEvent.setup();
    renderCombobox({ searchUsers });

    const input = screen.getByRole("combobox");
    await user.type(input, "ali");
    await waitFor(() => expect(searchUsers).toHaveBeenCalledWith("ali"));
    await user.clear(input);
    await user.type(input, "bob");
    await waitFor(() => expect(searchUsers).toHaveBeenCalledWith("bob"));

    // The stale "ali" request settles after the newer "bob" one was issued.
    resolvers.ali(responses.ali);
    resolvers.bob(responses.bob);

    expect(await screen.findByText("bob@test.com")).toBeInTheDocument();
    expect(screen.queryByText("alice@test.com")).not.toBeInTheDocument();
  });

  it("navigates candidates with the arrow keys and selects with Enter", async () => {
    const user = userEvent.setup();
    const { onSelect } = renderCombobox();

    const input = screen.getByRole("combobox");
    await user.type(input, "a");
    await screen.findByText("alice@test.com");

    await user.keyboard("{ArrowDown}");
    const options = screen.getAllByRole("option");
    expect(within(options[1]).getByText("bob@test.com")).toBeInTheDocument();
    expect(options[1]).toHaveClass("active");

    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith(bob.email);
  });

  it("closes the menu on Escape without selecting anything", async () => {
    const user = userEvent.setup();
    const { onSelect } = renderCombobox();

    await user.type(screen.getByRole("combobox"), "a");
    await screen.findByText("alice@test.com");
    await user.keyboard("{Escape}");

    expect(screen.queryByText("alice@test.com")).not.toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("closes the menu when a click lands outside the combobox", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <UserSearchCombobox
          excludedEmails={new Set()}
          placeholder="Search"
          searchUsers={vi.fn().mockResolvedValue([alice])}
          onSelect={vi.fn()}
        />
        <button type="button">Outside</button>
      </div>,
    );

    await user.type(screen.getByRole("combobox"), "a");
    await screen.findByText("alice@test.com");
    await user.click(screen.getByRole("button", { name: "Outside" }));

    expect(screen.queryByText("alice@test.com")).not.toBeInTheDocument();
  });
});
