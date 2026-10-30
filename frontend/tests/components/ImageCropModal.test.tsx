import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageCropModal } from "../../src/components/ImageCropModal";
import * as cropUtils from "../../src/utils/imageCrop";

vi.mock("../../src/utils/imageCrop", async original => ({
  ...await original<typeof cropUtils>(), renderSquareCrop: vi.fn(async () => new Blob(["crop"], { type: "image/jpeg" })),
  renderRectCrop: vi.fn(async () => new Blob(["rectangle"], { type: "image/jpeg" })),
}));

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:crop") });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
  vi.stubGlobal("PointerEvent", class extends MouseEvent {
    pointerId: number; pointerType: string;
    constructor(type: string, options: PointerEventInit = {}) {
      super(type, options); this.pointerId = options.pointerId ?? 1; this.pointerType = options.pointerType ?? "mouse";
    }
  });
  Object.defineProperty(HTMLElement.prototype, "setPointerCapture", { configurable: true, value: vi.fn() });
});
afterEach(() => vi.unstubAllGlobals());

function load() {
  const image = screen.getByAltText("Profile crop preview");
  Object.defineProperties(image, { naturalWidth: { value: 800 }, naturalHeight: { value: 400 } });
  fireEvent.load(image);
  vi.spyOn(image.parentElement!, "getBoundingClientRect").mockReturnValue({ width: 400, height: 200 } as DOMRect);
  return image;
}

describe("ImageCropModal", () => {
  it.each(["top left", "top right", "bottom left", "bottom right"])("resizes the %s corner using both keyboard axes and pointer movement", async corner => {
    const confirm = vi.fn();
    render(<ImageCropModal source="blob:photo" onConfirm={confirm} onCancel={vi.fn()} circular/>);
    const stage = load().parentElement!;
    const handle = screen.getByRole("button", { name: `Resize ${corner} crop corner` });
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) fireEvent.keyDown(handle, { key, shiftKey: key === "ArrowRight" });
    fireEvent.keyDown(handle, { key: "Enter" });
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 110, clientY: 100 });
    fireEvent.pointerUp(stage);
    fireEvent.pointerDown(handle, { pointerId: 2, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(stage, { pointerId: 2, clientX: 100, clientY: 105 });
    fireEvent.pointerCancel(stage);
    await userEvent.click(screen.getByRole("button", { name: "Use this crop" }));
    expect(confirm).toHaveBeenCalledOnce();
    const crop = confirm.mock.calls[0][1];
    expect(crop.x).toBeGreaterThanOrEqual(0); expect(crop.y).toBeGreaterThanOrEqual(0);
    expect(crop.x + crop.size / 2).toBeLessThanOrEqual(1);
    expect(crop.y + crop.size).toBeLessThanOrEqual(1);
  });

  it("moves the frame with arrow keys, wraps focus, and ignores unrelated pointer events", async () => {
    const confirm = vi.fn(), cancel = vi.fn();
    render(<ImageCropModal source="blob:photo" onConfirm={confirm} onCancel={cancel}/>);
    const stage = load().parentElement!;
    const frame = screen.getByRole("group", { name: "Crop frame" });
    fireEvent.keyDown(frame, { key: "Enter" });
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) fireEvent.keyDown(frame, { key, shiftKey: true });
    const initial = frame.getAttribute("style");
    fireEvent.pointerMove(stage, { pointerId: 99, clientX: 500, clientY: 500 });
    fireEvent.pointerDown(stage, { pointerType: "mouse", button: 2, pointerId: 1 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 100, clientY: 100 });
    expect(frame).toHaveAttribute("style", initial);
    fireEvent.pointerDown(frame, { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(stage, { pointerId: 99, clientX: 500, clientY: 500 });
    expect(frame).toHaveAttribute("style", initial);
    fireEvent.lostPointerCapture(stage);
    const dialog = screen.getByRole("dialog");
    dialog.focus(); fireEvent.keyDown(dialog, { key: "Tab" }); expect(frame).toHaveFocus();
    fireEvent.keyDown(frame, { key: "Tab", shiftKey: true }); expect(screen.getByRole("button", { name: "Use this crop" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "Tab" }); expect(frame).toHaveFocus();
    fireEvent.mouseDown(dialog); expect(cancel).not.toHaveBeenCalled();
    fireEvent.mouseDown(dialog.parentElement!); expect(cancel).toHaveBeenCalledOnce();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("renders a rectangular cover at the requested resolution", async () => {
    const confirm = vi.fn();
    render(<ImageCropModal source="blob:cover" aspectRatio={16/9} outputSize={1600} onConfirm={confirm} onCancel={vi.fn()}/>);
    const image = screen.getByAltText("Cover crop preview");
    Object.defineProperties(image, { naturalWidth: { value: 1600 }, naturalHeight: { value: 900 } });
    fireEvent.load(image);
    await userEvent.click(screen.getByRole("button", { name: "Use this crop" }));
    expect(cropUtils.renderRectCrop).toHaveBeenCalledWith(image, { x: 0.075, y: 0.075, width: 0.85, height: 0.85 }, 1600);
    expect(confirm).toHaveBeenCalledOnce();
  });

  it("reports unreadable images and keeps confirmation disabled", () => {
    render(<ImageCropModal source="blob:broken" onConfirm={vi.fn()} onCancel={vi.fn()}/>);
    fireEvent.error(screen.getByAltText("Profile crop preview"));
    expect(screen.getByRole("alert")).toHaveTextContent("could not be read");
    expect(screen.getByRole("button", { name: "Use this crop" })).toBeDisabled();
  });

  it("prevents dismissal during saving and reports a non-Error rejection", async () => {
    let reject: (reason: unknown) => void = () => {};
    const confirm = vi.fn(() => new Promise<void>((_resolve, fail) => { reject = fail; }));
    const cancel = vi.fn();
    render(<ImageCropModal source="blob:photo" onConfirm={confirm} onCancel={cancel}/>);
    load();
    await userEvent.click(screen.getByRole("button", { name: "Use this crop" }));
    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
    expect(cancel).not.toHaveBeenCalled();
    reject("Offline");
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save this crop. Try again.");
  });
  it("lets the user select an off-center square and confirms it once", async () => {
    const confirm = vi.fn();
    render(<ImageCropModal source={new Blob(["image"])} onConfirm={confirm} onCancel={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Use this crop" })).toBeDisabled();
    const image = load();
    const stage = image.parentElement!;
    const handle = screen.getByRole("button", { name: "Resize bottom right crop corner" });
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: -70, clientY: -70 });
    fireEvent.pointerUp(stage, { pointerId: 1 });
    fireEvent.pointerDown(screen.getByRole("group", { name: "Crop frame" }), { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 185, clientY: -15 });
    fireEvent.pointerUp(stage, { pointerId: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Use this crop" }));
    expect(confirm).toHaveBeenCalledWith(expect.any(Blob), { x: 0.75, y: 0, size: 0.5 });
    expect(cropUtils.renderSquareCrop).toHaveBeenCalledWith(image, { x: 0.75, y: 0, size: 0.5 }, 1024);
  });

  it("resets adjustments and cancels without saving", async () => {
    const confirm = vi.fn(), cancel = vi.fn();
    render(<ImageCropModal source="blob:photo" onConfirm={confirm} onCancel={cancel} />);
    load();
    fireEvent.keyDown(screen.getByRole("button", { name: "Resize bottom right crop corner" }), { key: "ArrowUp" });
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByRole("group", { name: "Crop frame" })).toHaveStyle({ width: "42.5%", height: "85%" });
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(cancel).toHaveBeenCalledOnce();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("retains the selection and allows retry after a failed save", async () => {
    const confirm = vi.fn().mockRejectedValueOnce(new Error("Upload failed")).mockResolvedValueOnce(undefined);
    render(<ImageCropModal source="blob:photo" onConfirm={confirm} onCancel={vi.fn()} />);
    load();
    fireEvent.keyDown(screen.getByRole("button", { name: "Resize bottom right crop corner" }), { key: "ArrowUp" });
    await userEvent.click(screen.getByRole("button", { name: "Use this crop" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Upload failed");
    expect(screen.getByRole("group", { name: "Crop frame" })).toHaveStyle({ height: "84%" });
    await userEvent.click(screen.getByRole("button", { name: "Use this crop" }));
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(2));
  });

  it("drags the image under the frame and keeps the saved crop inside the source", async () => {
    const confirm = vi.fn();
    render(<ImageCropModal source="blob:photo" onConfirm={confirm} onCancel={vi.fn()} />);
    const stage = load().parentElement!;
    fireEvent.pointerDown(stage, { pointerId: 2, pointerType: "touch", clientX: 200, clientY: 100 });
    fireEvent.pointerMove(stage, { pointerId: 2, pointerType: "touch", clientX: -800, clientY: -900 });
    fireEvent.pointerUp(stage, { pointerId: 2 });
    await userEvent.click(screen.getByRole("button", { name: "Use this crop" }));
    expect(confirm).toHaveBeenCalledWith(expect.any(Blob), { x: 0.575, y: 0.15, size: 0.85 });
  });

  it("supports escape cancellation and cleans up its object URL", () => {
    const cancel = vi.fn();
    const view = render(<ImageCropModal source={new Blob(["image"])} onConfirm={vi.fn()} onCancel={cancel} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(cancel).toHaveBeenCalledOnce();
    view.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:crop");
    expect(document.body.style.overflow).toBe("");
  });
});
