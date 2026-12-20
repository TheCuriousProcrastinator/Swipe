import { describe, expect, it, vi } from "vitest";
import { captureVideoFrame } from "./captureVideoFrame";

function fixture(width = 1080, height = 1920) {
  const video = { seeking: false, readyState: 2, videoWidth: width, videoHeight: height, pause: vi.fn() };
  const drawImage = vi.fn();
  const canvas = { width: 0, height: 0, getContext: vi.fn(() => ({ drawImage })), toDataURL: vi.fn(() => "data:image/png;base64,YWJj") };
  const capture = () => captureVideoFrame(video as unknown as HTMLVideoElement, canvas as unknown as HTMLCanvasElement);
  return { video, canvas, drawImage, capture };
}

describe("captureVideoFrame", () => {
  it("captures the displayed portrait frame, not a timestamp", () => {
    const f = fixture();
    expect(f.capture()).toBe("YWJj");
    expect(f.video.pause).toHaveBeenCalledOnce();
    expect(f.drawImage).toHaveBeenCalledWith(f.video, 0, 0, 360, 640);
  });
  it("preserves landscape proportions", () => {
    const f = fixture(1920, 1080);
    f.capture();
    expect(f.drawImage).toHaveBeenCalledWith(f.video, 0, 0, 640, 360);
  });
  it("rejects seeking and unloaded frames", () => {
    const f = fixture();
    f.video.seeking = true;
    expect(f.capture).toThrow();
    f.video.seeking = false;
    f.video.readyState = 1;
    expect(f.capture).toThrow();
    expect(f.drawImage).not.toHaveBeenCalled();
  });
  it("rejects invalid canvas encoding", () => {
    const f = fixture();
    f.canvas.toDataURL.mockReturnValue("data:,");
    expect(f.capture).toThrow();
  });
});
