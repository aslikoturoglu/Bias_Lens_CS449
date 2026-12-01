/**
 * Draws the current video frame onto the canvas, flipped horizontally.
 * Used as a QR-decode fallback for codes presented mirrored (e.g. reflected
 * in a mirror, or shown mirrored on another screen) — never applied to the
 * primary decode path. Returns false if the video has no dimensions yet.
 */
export function drawMirroredFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): boolean {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) return false;

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  ctx.save();
  ctx.scale(-1, 1);
  ctx.drawImage(video, -width, 0, width, height);
  ctx.restore();
  return true;
}
