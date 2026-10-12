import { afterEach, describe, expect, it, vi } from "vitest";
import { renderSquareCrop, squareCrop } from "../../src/utils/imageCrop";

afterEach(() => vi.restoreAllMocks());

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

  it.each([[255, 255], [256, 256], [257, 256], [0.2, 1]])("a %s pixel crop is capped without upscaling", async (side, expected) => {
    const context = { drawImage: vi.fn(), fillRect: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
    const encode = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(callback => callback(new Blob(["jpeg"])));
    const image = { naturalWidth: 400, naturalHeight: 400 } as HTMLImageElement;
    await renderSquareCrop(image, { x: 0, y: 0, size: side / 400 }, 256);
    const canvas = encode.mock.instances[0];
    expect([canvas.width, canvas.height]).toEqual([expected, expected]);
    const [source, x, y, sourceWidth, sourceHeight, dx, dy, width, height] = context.drawImage.mock.calls[0];
    expect(source).toBe(image);
    expect([x, y, dx, dy, width, height]).toEqual([0, 0, 0, 0, expected, expected]);
    expect(sourceWidth).toBeCloseTo(side);
    expect(sourceHeight).toBeCloseTo(side);
  });

  it("missing canvas support rejects before encoding an upload", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const encode = vi.spyOn(HTMLCanvasElement.prototype, "toBlob");
    await expect(renderSquareCrop({ naturalWidth: 400, naturalHeight: 400 } as HTMLImageElement,
      { x: 0, y: 0, size: 1 }, 256)).rejects.toThrow("Your browser cannot crop images.");
    expect(encode).not.toHaveBeenCalled();
  });

  it("failed JPEG encoding rejects instead of returning an empty file", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn(), fillRect: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(callback => callback(null));
    await expect(renderSquareCrop({ naturalWidth: 400, naturalHeight: 400 } as HTMLImageElement,
      { x: 0, y: 0, size: 1 }, 256)).rejects.toThrow("That image could not be cropped.");
  });
});
