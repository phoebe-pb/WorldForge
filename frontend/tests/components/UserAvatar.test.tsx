import { fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UserAvatar, UserAvatarLoaderContext, CurrentUserAvatarContext } from "../../src/components/UserAvatar";

afterEach(() => vi.unstubAllGlobals());

describe("UserAvatar", () => {
  it("uses the specified author's photo and falls back on image errors", () => {
    const { container, rerender } = render(<CurrentUserAvatarContext.Provider value="blob:me"><UserAvatar user={{ display_name: "Test5", avatar_url: "https://example.test/test5.png" }}/></CurrentUserAvatarContext.Provider>);
    expect(container.querySelector("img")).toHaveAttribute("src", "https://example.test/test5.png");
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("T");
    rerender(<UserAvatar user={{ display_name: "Test5", avatar_url: "https://example.test/new.png" }}/>);
    expect(container.querySelector("img")).toHaveAttribute("src", "https://example.test/new.png");
  });

  it("never uses the current user's photo for an author without a photo", () => {
    const { container } = render(<CurrentUserAvatarContext.Provider value="blob:me"><UserAvatar user={{ display_name: "User1" }}/></CurrentUserAvatarContext.Provider>);
    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("U");
  });

  it("loads protected photos and releases object URLs", async () => {
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:author"), revokeObjectURL: revoke });
    const loader = vi.fn().mockResolvedValue(new Blob(["photo"]));
    const { container, unmount } = render(<UserAvatarLoaderContext.Provider value={loader}><UserAvatar user={{ display_name: "Bob", avatar_url: "/forums/threads/t1/authors/bob/avatar?v=1" }}/></UserAvatarLoaderContext.Provider>);
    await waitFor(() => expect(container.querySelector("img")).toHaveAttribute("src", "blob:author"));
    expect(loader).toHaveBeenCalledWith("/forums/threads/t1/authors/bob/avatar?v=1");
    unmount();
    expect(revoke).toHaveBeenCalledWith("blob:author");
  });

  it("keeps initials when the protected image cannot be loaded", async () => {
    const loader = vi.fn().mockRejectedValue(new Error("Not available"));
    const { container } = render(<UserAvatarLoaderContext.Provider value={loader}><UserAvatar user={{ display_name: "Bob", avatar_url: "/photo" }}/></UserAvatarLoaderContext.Provider>);
    await waitFor(() => expect(loader).toHaveBeenCalled());
    expect(container).toHaveTextContent("B");
    expect(container.querySelector("img")).toBeNull();
  });
});
