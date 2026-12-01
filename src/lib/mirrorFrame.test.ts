import { describe, expect, it, vi } from "vitest";
import { drawMirroredFrame } from "./mirrorFrame.ts";

function makeVideo(videoWidth: number, videoHeight: number): HTMLVideoElement {
  return { videoWidth, videoHeight } as HTMLVideoElement;
}

function makeCanvasWithSpyContext() {
  const ctx = {
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    drawImage: vi.fn(),
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
  } as unknown as HTMLCanvasElement;
  return { canvas, ctx };
}

describe("drawMirroredFrame", () => {
  it("sizes the canvas to the video's dimensions", () => {
    const video = makeVideo(640, 480);
    const { canvas } = makeCanvasWithSpyContext();
    drawMirroredFrame(video, canvas);
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(480);
  });

  it("flips horizontally by scaling -1 on the x axis before drawing", () => {
    const video = makeVideo(640, 480);
    const { canvas, ctx } = makeCanvasWithSpyContext();
    drawMirroredFrame(video, canvas);
    expect(ctx.scale).toHaveBeenCalledWith(-1, 1);
    expect(ctx.drawImage).toHaveBeenCalledWith(video, -640, 0, 640, 480);
  });

  it("wraps the transform in save/restore so it does not leak", () => {
    const video = makeVideo(320, 240);
    const { canvas, ctx } = makeCanvasWithSpyContext();
    drawMirroredFrame(video, canvas);
    expect(ctx.save).toHaveBeenCalledTimes(1);
    expect(ctx.restore).toHaveBeenCalledTimes(1);
  });

  it("returns false and does nothing when the video has no dimensions yet", () => {
    const video = makeVideo(0, 0);
    const { canvas, ctx } = makeCanvasWithSpyContext();
    const result = drawMirroredFrame(video, canvas);
    expect(result).toBe(false);
    expect(ctx.drawImage).not.toHaveBeenCalled();
  });

  it("returns true when the frame was drawn successfully", () => {
    const video = makeVideo(640, 480);
    const { canvas } = makeCanvasWithSpyContext();
    expect(drawMirroredFrame(video, canvas)).toBe(true);
  });
});
