import { afterEach, expect, test, vi } from "vitest";
import { resizeAvatarImage, resizeCoverImage } from "../../src/utils/imageResize";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function canvasFixture(width, height, encoded = new Blob(["encoded"], { type: "image/webp" })) {
  const bitmap = { width, height, close: vi.fn() };
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
  const context = { drawImage: vi.fn(), imageSmoothingQuality: "low" };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context);
  const encode = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function(callback) {
    callback(encoded);
  });
  return { bitmap, context, encode, encoded };
}
const image = type => new File(["source"], "photo", { type: type ?? "image/png" });

test.each([
  [1599, 800, 1599, 800],
  [1600, 800, 1600, 800],
  [1601, 800, 1600, 800],
  [3200, 1800, 1600, 900],
  [400, 800, 400, 800],
])("cover %s×%s is bounded without upscaling and preserves aspect ratio", async (width, height, expectedWidth, expectedHeight) => {
  const { bitmap, context, encode, encoded } = canvasFixture(width, height);
  await expect(resizeCoverImage(image())).resolves.toBe(encoded);
  const canvas = encode.mock.instances[0];
  expect([canvas.width, canvas.height]).toEqual([expectedWidth, expectedHeight]);
  expect(context.drawImage).toHaveBeenCalledWith(bitmap, 0, 0, width, height, 0, 0, expectedWidth, expectedHeight);
  expect(bitmap.close).toHaveBeenCalledOnce();
});

test.each([[800, 400, 200, 0, 400], [400, 800, 0, 200, 400], [100, 100, 0, 0, 100]])(
  "avatar %s×%s crops the centre square before producing 256 pixels",
  async (width, height, x, y, side) => {
    const { bitmap, context } = canvasFixture(width, height);
    await resizeAvatarImage(image("image/jpeg"));
    expect(context.drawImage).toHaveBeenCalledWith(bitmap, x, y, side, side, 0, 0, 256, 256);
    expect(bitmap.close).toHaveBeenCalledOnce();
  },
);

test("PNG encoding fallback is accepted for a WebP source", async () => {
  const { encoded, encode } = canvasFixture(500, 300, new Blob(["png"], { type: "image/png" }));
  await expect(resizeCoverImage(image("image/webp"))).resolves.toBe(encoded);
  expect(encode).toHaveBeenCalledWith(expect.any(Function), "image/webp", 0.85);
});

test.each(["image/gif", "image/svg+xml", "text/plain", ""])("unsupported MIME %s is rejected before decoding", async type => {
  canvasFixture(400, 400);
  await expect(resizeCoverImage(image(type))).rejects.toThrow("Choose a PNG, JPG or WebP image.");
  expect(createImageBitmap).not.toHaveBeenCalled();
});

test("corrupt image bytes produce a readable validation error", async () => {
  canvasFixture(400, 400);
  createImageBitmap.mockRejectedValue(new Error("Decode failed"));
  await expect(resizeCoverImage(image())).rejects.toThrow("That image could not be read.");
});

test("unavailable canvas support releases the decoded bitmap", async () => {
  const { bitmap } = canvasFixture(400, 400);
  HTMLCanvasElement.prototype.getContext.mockReturnValue(null);
  await expect(resizeCoverImage(image())).rejects.toThrow("Your browser cannot resize images.");
  expect(bitmap.close).toHaveBeenCalledOnce();
});

test("failed encoding releases the bitmap and does not return an empty upload", async () => {
  const { bitmap } = canvasFixture(400, 400, null);
  await expect(resizeCoverImage(image())).rejects.toThrow("That image could not be resized.");
  expect(bitmap.close).toHaveBeenCalledOnce();
});
