import { describe, expect, it, vi } from "vitest";
import { renderSquareCrop, squareCrop } from "../../src/utils/imageCrop";

describe("square image cropping", () => {
  it("fits landscape and portrait center crops within the source", () => {
    expect(squareCrop(800, 400, 1, 50, 50)).toEqual({ x: 0.25, y: 0, size: 1 });
    expect(squareCrop(400, 800, 1, 50, 50)).toEqual({ x: 0, y: 0.25, size: 1 });
    expect(squareCrop(800, 400, 2, 100, 0)).toEqual({ x: 0.75, y: 0, size: 0.5 });
  });

  it("exports the selected source area at avatar resolution", async () => {
    const draw = vi.fn();
    const context = { drawImage: draw, fillRect: vi.fn() };
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
    const encode = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(callback => callback(new Blob(["jpeg"], { type: "image/jpeg" })));
    try {
      const image = { naturalWidth: 1600, naturalHeight: 800 } as HTMLImageElement;
      const output = await renderSquareCrop(image, { x: 0.5, y: 0.25, size: 0.5 }, 256);
      expect(draw).toHaveBeenCalledWith(image, 800, 200, 400, 400, 0, 0, 256, 256);
      expect(output.type).toBe("image/jpeg");
    } finally { getContext.mockRestore(); encode.mockRestore(); }
  });
});
