import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { WorldCoverLoaderContext } from "../../src/components/WorldCover";
import { WorldCoverSettings } from "../../src/components/WorldCoverSettings";
import { World } from "../../src/types";

const resizedCover = new Blob(["resized"], { type: "image/webp" });
vi.mock("../../src/utils/imageResize", () => ({
  COVER_MAX_WIDTH: 1600,
  resizeCoverImage: vi.fn(async () => resizedCover),
}));
vi.mock("../../src/utils/imageCrop", async original => ({
  ...await original<typeof import("../../src/utils/imageCrop")>(),
  renderRectCrop: vi.fn(async () => new Blob(["cropped"], { type: "image/jpeg" })),
}));

async function confirmCoverCrop() {
  const image = screen.getByAltText("Cover crop preview");
  Object.defineProperties(image, { naturalWidth: { value: 1600 }, naturalHeight: { value: 900 } });
  fireEvent.load(image);
  await userEvent.click(screen.getByRole("button", { name: "Save cover" }));
}

const world: World = {
  id: "w1",
  name: "Elyria",
  description: "",
  visibility: "private",
  role: "owner",
  updated_at: "2026-01-01T00:00:00Z",
  cover_image_updated_at: null,
};

function renderSettings(overrides: Partial<Parameters<typeof WorldCoverSettings>[0]> = {}) {
  const api = vi.fn();
  const onWorldUpdated = vi.fn();
  const loadCover = vi.fn(async () => "blob:cover");
  render(
    <WorldCoverLoaderContext.Provider value={loadCover}>
      <WorldCoverSettings api={api as never} world={world} canEdit onWorldUpdated={onWorldUpdated} {...overrides} />
    </WorldCoverLoaderContext.Provider>,
  );
  return { api, onWorldUpdated, loadCover };
}

describe("WorldCoverSettings", () => {
  it("opens the picker, validates the file type and cancels a crop without a write", async () => {
    const { api } = renderSettings();
    const input = screen.getByTestId("world-cover-input");
    const clicked = vi.spyOn(input, "click");
    await userEvent.click(screen.getByRole("button", { name: "Upload cover" }));
    expect(clicked).toHaveBeenCalledOnce();
    fireEvent.change(input, { target: { files: [] } });
    fireEvent.change(input, { target: { files: [new File(["x"], "x.gif", { type: "image/gif" })] } });
    expect(screen.getByRole("alert")).toHaveTextContent("PNG, JPG or WebP");
    fireEvent.change(input, { target: { files: [new File(["x"], "x.png", { type: "image/png" })] } });
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  it("retains the cover and reports an unstructured removal failure", async () => {
    const { api, onWorldUpdated } = renderSettings({ world: { ...world, cover_image_updated_at: "1" } });
    api.mockRejectedValue("Offline");
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not update the cover image");
    expect(onWorldUpdated).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Change cover" })).toBeEnabled();
  });
  it("shows an empty state and an upload button when there is no cover", () => {
    renderSettings();

    expect(screen.getByText("No cover image yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Upload cover/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove/ })).not.toBeInTheDocument();
  });

  it("loads and shows the existing cover", async () => {
    const { loadCover } = renderSettings({ world: { ...world, cover_image_updated_at: "2026-09-29T00:00:00Z" } });

    await waitFor(() => expect(loadCover).toHaveBeenCalledWith("w1", "2026-09-29T00:00:00Z"));
    expect(screen.getByRole("button", { name: /Change cover/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Remove/ })).toBeInTheDocument();
  });

  it("uploads a chosen cover only after crop confirmation", async () => {
    const updated = { ...world, cover_image_updated_at: "2026-09-29T00:00:00Z" };
    const { api, onWorldUpdated } = renderSettings();
    api.mockResolvedValue(updated);

    fireEvent.change(screen.getByTestId("world-cover-input"), {
      target: { files: [new File(["img"], "cover.png", { type: "image/png" })] },
    });

    expect(api).not.toHaveBeenCalled();
    await confirmCoverCrop();
    await waitFor(() => expect(onWorldUpdated).toHaveBeenCalledWith(updated));
    const [path, options] = api.mock.calls[0];
    expect(path).toBe("/worlds/w1/cover");
    expect(options.method).toBe("PUT");
    expect(await ((options.body as FormData).get("file") as Blob).text()).toBe("resized");
  });

  it("removes the cover", async () => {
    const user = userEvent.setup();
    const { api, onWorldUpdated } = renderSettings({ world: { ...world, cover_image_updated_at: "2026-09-29T00:00:00Z" } });
    api.mockResolvedValue({ ...world, cover_image_updated_at: null });

    await user.click(screen.getByRole("button", { name: /Remove/ }));

    await waitFor(() => expect(onWorldUpdated).toHaveBeenCalledWith({ ...world, cover_image_updated_at: null }));
    expect(api).toHaveBeenCalledWith("/worlds/w1/cover", { method: "DELETE" });
  });

  it("shows the error when an upload fails", async () => {
    const { api } = renderSettings();
    api.mockRejectedValue(new Error("Cover images must be 2 MB or smaller"));

    fireEvent.change(screen.getByTestId("world-cover-input"), {
      target: { files: [new File(["img"], "cover.png", { type: "image/png" })] },
    });

    await confirmCoverCrop();
    expect((await screen.findAllByRole("alert")).every(alert => alert.textContent?.includes("Cover images must be 2 MB or smaller"))).toBe(true);
    expect(screen.getByRole("dialog", { name: "Crop world cover" })).toBeInTheDocument();
  });

  it("is read-only for members who cannot edit", () => {
    renderSettings({ canEdit: false });

    expect(screen.queryByRole("button", { name: /Upload cover/ })).not.toBeInTheDocument();
    expect(screen.getByText("Only the world owner can change the cover image.")).toBeInTheDocument();
  });
});
