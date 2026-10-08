export type SquareCrop = { x: number; y: number; size: number };

/** Coordinates are fractions of image dimensions; size is a fraction of its shorter edge. */
export function squareCrop(width: number, height: number, zoom: number, horizontal: number, vertical: number): SquareCrop {
  const side = Math.min(width, height) / zoom;
  return { x: (width - side) * horizontal / 100 / width,
    y: (height - side) * vertical / 100 / height, size: 1 / zoom };
}

export async function renderSquareCrop(image: HTMLImageElement, crop: SquareCrop, maxSize: number): Promise<Blob> {
  const side = Math.min(image.naturalWidth, image.naturalHeight) * crop.size;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.max(1, Math.min(maxSize, Math.round(side)));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser cannot crop images.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, crop.x * image.naturalWidth, crop.y * image.naturalHeight, side, side,
    0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error("That image could not be cropped.");
  return blob;
}
