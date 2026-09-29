export const AVATAR_SIZE = 256;
export const COVER_MAX_WIDTH = 1600;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];

type SourceRect = { x: number; y: number; width: number; height: number };

async function redraw(
  file: File,
  plan: (width: number, height: number) => { source: SourceRect; width: number; height: number },
): Promise<Blob> {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error("Choose a PNG, JPG or WebP image.");
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That image could not be read.");
  });
  try {
    const { source, width, height } = plan(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser cannot resize images.");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, source.x, source.y, source.width, source.height, 0, 0, width, height);
    // Browsers without WebP encoding fall back to PNG, which the backend also accepts.
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    if (!blob) throw new Error("That image could not be resized.");
    return blob;
  } finally {
    bitmap.close();
  }
}

/** Center-crops to a square and scales to AVATAR_SIZE, keeping uploads to tens of KB. */
export function resizeAvatarImage(file: File): Promise<Blob> {
  return redraw(file, (width, height) => {
    const side = Math.min(width, height);
    return {
      source: { x: (width - side) / 2, y: (height - side) / 2, width: side, height: side },
      width: AVATAR_SIZE,
      height: AVATAR_SIZE,
    };
  });
}

/** Scales a cover down to at most COVER_MAX_WIDTH wide, keeping its aspect ratio. */
export function resizeCoverImage(file: File): Promise<Blob> {
  return redraw(file, (width, height) => {
    const scale = Math.min(1, COVER_MAX_WIDTH / width);
    return {
      source: { x: 0, y: 0, width, height },
      width: Math.round(width * scale),
      height: Math.round(height * scale),
    };
  });
}
