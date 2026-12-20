import sharp from "sharp";

/** Longest side, in pixels, of the logo as drawn on documents. Printed at about 1.5 inches, so this is already sharp. */
export const LOGO_MAX_PX = 600;

/**
 * Shrinks a PNG/JPEG logo so its longest side is at most `max` px (never enlarges). Keeps the format and transparency.
 * Returns the original bytes if the image is already small or cannot be processed, so a logo is never lost to this step.
 */
export async function shrinkLogo(image: Buffer, format: "png" | "jpg", max = LOGO_MAX_PX): Promise<Buffer> {
  try {
    const img = sharp(image, { failOn: "none" });
    const { width = 0, height = 0 } = await img.metadata();
    if (Math.max(width, height) <= max) return image;
    const resized = img.rotate().resize(max, max, { fit: "inside", withoutEnlargement: true });
    return await (format === "png" ? resized.png({ compressionLevel: 9 }) : resized.jpeg({ quality: 90 })).toBuffer();
  } catch {
    return image;
  }
}
