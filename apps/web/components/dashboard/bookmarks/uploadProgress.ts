import { zUploadResponseSchema } from "@karakeep/shared/types/uploads";

export function uploadWithProgress(file: File, signal: AbortSignal, progress: (fraction: number) => void) {
  return new Promise<ReturnType<typeof zUploadResponseSchema.parse>>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const cleanup = () => signal.removeEventListener("abort", abort);
    if (signal.aborted) { reject(new DOMException("Cancelled", "AbortError")); return; }
    xhr.open("POST", "/api/assets");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) progress(Math.min(1, event.loaded / event.total));
    };
    xhr.onload = () => {
      cleanup();
      try {
        if (xhr.status < 200 || xhr.status >= 300) throw new Error(`Upload failed (${xhr.status})`);
        const result = zUploadResponseSchema.parse(JSON.parse(xhr.responseText));
        progress(1);
        resolve(result);
      } catch (error) { reject(error); }
    };
    xhr.onerror = () => { cleanup(); reject(new Error("Upload connection failed")); };
    xhr.onabort = () => { cleanup(); reject(new DOMException("Cancelled", "AbortError")); };
    signal.addEventListener("abort", abort, { once: true });
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}
