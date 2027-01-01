import sharp from "sharp";

/** The size of an image, and the number and bounds of its pixels that are not transparent. */
export async function drawnPixels(image: string | Uint8Array) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const drawn = { width: info.width, height: info.height, count: 0, left: info.width, top: info.height, right: 0, bottom: 0 };
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] === 0) continue;
    drawn.count++;
    drawn.left = Math.min(drawn.left, x); drawn.right = Math.max(drawn.right, x + 1);
    drawn.top = Math.min(drawn.top, y); drawn.bottom = Math.max(drawn.bottom, y + 1);
  }
  return drawn;
}
