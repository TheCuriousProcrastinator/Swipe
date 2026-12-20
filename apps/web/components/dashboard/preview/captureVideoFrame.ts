export function captureVideoFrame(video: HTMLVideoElement, canvas: HTMLCanvasElement): string {
  if (video.seeking || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    throw new Error("Wait for the video frame to load");
  }
  video.pause();
  const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.max(2, Math.round(video.videoWidth * scale / 2) * 2);
  canvas.height = Math.max(2, Math.round(video.videoHeight * scale / 2) * 2);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to capture video frame");
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/png");
  if (!url.startsWith("data:image/png;base64,") || url.length > 6_990_000) {
    throw new Error("Unable to encode video frame");
  }
  return url.slice("data:image/png;base64,".length);
}
