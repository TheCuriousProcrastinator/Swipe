"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { loadPreviewFont } from "@/lib/fontPreviewRepair";
import { getAssetUrl } from "@karakeep/shared/utils/assetUtils";
import { isFontMime, MAX_FONT_BYTES } from "@karakeep/shared/swipe/fontTypes";

// FontFace invokes the browser's font sanitizer. No local system installation,
// remote provider URLs or CSS generated from uploaded filenames.
export default function FontSpecimen({assetId, sample = "Aa Bb Cc", fontSize = 36, lineHeight, className}: {
  assetId: string; sample?: string; fontSize?: number; lineHeight?: number; className?: string;
}) {
  const element = useRef<HTMLDivElement>(null);
  const family = `SwipeFont_${useId().replace(/[^a-zA-Z0-9_]/g, "_")}`;
  const [status, setStatus] = useState<{ assetId: string; ready: boolean } | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    let face: FontFace | undefined;
    let started = false;
    let observer: IntersectionObserver | undefined;
    async function load() {
      if (started || abort.signal.aborted) return;
      started = true;
      observer?.disconnect();
      try {
        const response = await fetch(getAssetUrl(assetId), { credentials: "same-origin", signal: abort.signal });
        const mime = response.headers.get("content-type")?.split(";")[0];
        if (!response.ok || !isFontMime(mime) || Number(response.headers.get("content-length")) > MAX_FONT_BYTES) throw new Error("Invalid font response");
        const bytes = await response.arrayBuffer();
        if (!bytes.byteLength || bytes.byteLength > MAX_FONT_BYTES || abort.signal.aborted) throw new Error("Invalid font response");
        const loaded = await loadPreviewFont(family, bytes, abort.signal);
        if (abort.signal.aborted) return;
        face = loaded;
        document.fonts.add(face);
        setStatus({assetId, ready: true});
      } catch {
        if (!abort.signal.aborted) setStatus({assetId, ready: false});
      }
    }
    if (element.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) void load(); }, {rootMargin: "200px"});
      observer.observe(element.current);
    } else void load();
    return () => { abort.abort(); observer?.disconnect(); if (face) document.fonts.delete(face); };
  }, [assetId, family]);
  const current = status?.assetId === assetId ? status : null;
  return <div ref={element} className={cn("flex min-h-0 items-center justify-center overflow-hidden bg-muted/40 p-3 text-center",className)}>
    {current?.ready ? lineHeight === undefined ? <span className="max-w-full break-words whitespace-pre-wrap" style={{fontFamily: family, fontSize, lineHeight: 1.25, fontSynthesis: "none"}}>{sample}</span> : <div className="min-w-0 w-full max-w-full whitespace-pre-wrap" style={{fontFamily: family, fontSize, lineHeight, fontSynthesis: "none", overflowWrap: "anywhere"}}>
      {sample.split("\n").map((line, index) => <div key={index} style={{minHeight: `${lineHeight}em`, marginTop: index ? "0.25em" : 0}}>{line || "\u00a0"}</div>)}
    </div> :
      <span className="text-xs text-muted-foreground">{current ? "Font preview unavailable" : "Loading font…"}</span>}
  </div>;
}
