"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { canCopyImage, copyStoredImage, isLocalImageAssetUrl } from "@/lib/copyStoredImage";
import { toast } from "sonner";
import {
  Copy,
  ExternalLink,
  Maximize,
  Minus,
  Plus,
} from "lucide-react";

import {
  scaledImageSize,
  doubleClickZoomIndex,
  dragScrollPosition,
  ZOOM_LEVELS,
  type ImageSize,
} from "./previewPresentation";

export default function ImagePreview({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<ImageSize>({
    width: 0,
    height: 0,
  });
  const [naturalSize, setNaturalSize] = useState<ImageSize | null>(null);
  const [zoomIndex, setZoomIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const [clipboardAvailable, setClipboardAvailable] = useState(false);
  const [copying, setCopying] = useState(false);
  useEffect(() => { setClipboardAvailable(canCopyImage()); }, []);
  const [dragging, setDragging] = useState(false);
  const dragged = useRef(false);

  const drag = useRef<{
    pointerId: number;
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);

  function endDrag(pointerId: number) {
    if (drag.current?.pointerId === pointerId) {
      drag.current = null;
      setDragging(false);
    }
  }

  const zoom = ZOOM_LEVELS[zoomIndex];
  const size = naturalSize
    ? scaledImageSize(naturalSize, viewport, zoom)
    : null;

  const canPan =
    zoomIndex > 0 &&
    !!size &&
    (size.width > viewport.width || size.height > viewport.height);

  useEffect(() => {
    const element = frameRef.current;
    if (!element) return;

    const measure = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      setViewport(previous => previous.width === width && previous.height === height ? previous : { width, height });
    };

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;

    element.scrollLeft =
      Math.max(0, element.scrollWidth - element.clientWidth) / 2;
    element.scrollTop =
      Math.max(0, element.scrollHeight - element.clientHeight) / 2;
  }, [zoomIndex]);

  return (
    <div className="flex h-full min-h-0 min-w-0 w-full flex-col">
      <div ref={frameRef} className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl">
      <div
        ref={viewportRef}
        tabIndex={0}
        role="region"
        aria-label="Image preview"
        data-preview-pan=""
        className={
          "absolute inset-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring " +
          (zoomIndex === 0 ? "overflow-hidden " : "overflow-auto ") +
          (dragging ? "cursor-grabbing" : canPan ? "cursor-grab" : "cursor-zoom-in")
        }
        onDoubleClick={(event) => {
          if (!size || failed || dragged.current) return;
          event.preventDefault();
          setZoomIndex(doubleClickZoomIndex);
        }}
        onPointerDown={(event) => {
          dragged.current = false;
          if (
            !canPan ||
            event.pointerType !== "mouse" ||
            event.button !== 0
          ) return;

          const element = event.currentTarget;
          drag.current = {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            left: element.scrollLeft,
            top: element.scrollTop,
          };
          element.setPointerCapture(event.pointerId);
          setDragging(true);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start || start.pointerId !== event.pointerId) return;

          if (
            !dragged.current &&
            Math.hypot(
              event.clientX - start.x,
              event.clientY - start.y,
            ) < 4
          ) return;

          dragged.current = true;
          const position = dragScrollPosition(start, {
            x: event.clientX,
            y: event.clientY,
          });
          event.currentTarget.scrollLeft = position.left;
          event.currentTarget.scrollTop = position.top;
        }}
        onPointerUp={(event) => endDrag(event.pointerId)}
        onPointerCancel={(event) => endDrag(event.pointerId)}
        onLostPointerCapture={(event) => endDrag(event.pointerId)}
      >
        <div
          className="flex min-h-full min-w-full items-center justify-center"
          style={
            zoomIndex > 0 && size
              ? { width: size.width, height: size.height }
              : { width: "100%", height: "100%" }
          }
        >
          {failed ? (
            <p className="text-sm text-muted-foreground">
              Unable to load the image.
            </p>
          ) : (
            <Image
              src={src}
              alt={alt}
              width={naturalSize?.width ?? 0}
              height={naturalSize?.height ?? 0}
              unoptimized
              draggable={false}
              onLoad={(event) => {
                const image = event.currentTarget;
                setNaturalSize({
                  width: image.naturalWidth,
                  height: image.naturalHeight,
                });
              }}
              onError={() => setFailed(true)}
              className={
                zoomIndex > 0 && size
                  ? "block max-w-none shrink-0 select-none rounded-sm bg-muted-foreground/20"
                  : "block h-auto w-auto max-h-full max-w-full min-h-0 min-w-0 select-none object-scale-down rounded-sm"
              }
              style={
                zoomIndex > 0 && size
                  ? { width: size.width, height: size.height }
                  : undefined
              }
            />
          )}
        </div>
      </div>

      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-center gap-1 pt-3">
        <div className="flex items-center gap-1 rounded-xl border bg-card p-1">
          <Button
            type="button"
            variant="ghost"
            size="none"
            aria-label="Zoom out"
            title="Zoom out"
            className="size-9 max-sm:size-11"
            disabled={!size || failed || zoomIndex === 0}
            onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
          >
            <Minus className="size-4" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="none"
            aria-label="Fit image"
            title="Fit image"
            className="h-9 min-w-20 gap-2 px-2 text-xs max-sm:h-11"
            onClick={() => setZoomIndex(0)}
          >
            <Maximize className="size-3.5" />
            {zoomIndex === 0 ? "Fit" : `${Math.round(zoom * 100)}% of fit`}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="none"
            aria-label="Zoom in"
            title="Zoom in"
            className="size-9 max-sm:size-11"
            disabled={
              !size || failed || zoomIndex === ZOOM_LEVELS.length - 1
            }
            onClick={() =>
              setZoomIndex((i) =>
                Math.min(ZOOM_LEVELS.length - 1, i + 1),
              )
            }
          >
            <Plus className="size-4" />
          </Button>
        </div>

        {isLocalImageAssetUrl(src) && (
          <Button
            type="button" variant="ghost" size="sm"
            className="text-muted-foreground max-sm:h-11"
            disabled={!clipboardAvailable || failed || copying}
            onClick={async () => {
              setCopying(true);
              try {
                await copyStoredImage(src);
                toast.success("Image copied to clipboard");
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Unable to copy image. Download the original instead.");
              } finally {
                setCopying(false);
              }
            }}>
            <Copy className="size-4" />
            {copying ? "Copying…" : "Copy image"}
          </Button>
        )}
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-muted-foreground max-sm:h-11"
        >
          <Link href={src} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="size-4" />
            Open original
          </Link>
        </Button>
      </div>
    </div>
  );
}
