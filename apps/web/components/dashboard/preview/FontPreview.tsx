"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import FontSpecimen from "@/components/dashboard/bookmarks/FontSpecimen";
import { getAssetUrl } from "@karakeep/shared/utils/assetUtils";
import type { ZBookmarkedAsset } from "@karakeep/shared/types/bookmarks";
import { DEFAULT_SAMPLE, DEFAULT_LINE_HEIGHT, MIN_LINE_HEIGHT, MAX_LINE_HEIGHT, fontMetadataRows } from "./fontPreviewPresentation";

export default function FontPreview({font}: {font: ZBookmarkedAsset}) {
  const [sample, setSample] = useState(DEFAULT_SAMPLE);
  const [fontSize,setFontSize] = useState(36);
  const [lineHeight,setLineHeight] = useState(DEFAULT_LINE_HEIGHT);
  const metadata = fontMetadataRows(font.content);
  return <div className="flex h-full min-h-0 flex-col gap-4 overflow-auto p-4">
    <div className="flex flex-wrap items-end gap-4">
      <label className="min-w-0 flex-1 basis-64 space-y-1 text-sm">Preview text
        <textarea rows={4} className="block w-full resize-y rounded-md border bg-background p-2 text-sm leading-relaxed" value={sample} maxLength={500} onChange={e=>setSample(e.currentTarget.value)} />
      </label>
      <div className="flex flex-wrap gap-4 rounded-lg border p-3">
        <label className="space-y-2 text-sm">Size: {fontSize}px
          <input aria-label="Font size" className="block w-32 accent-foreground" type="range" min={12} max={96} value={fontSize} onChange={e=>setFontSize(Number(e.currentTarget.value))} />
        </label>
        <label className="space-y-2 text-sm">Line spacing: {lineHeight.toFixed(1)}×
          <input aria-label="Line spacing" className="block w-32 accent-foreground" type="range" min={MIN_LINE_HEIGHT} max={MAX_LINE_HEIGHT} step={0.1} value={lineHeight} onChange={e=>setLineHeight(Number(e.currentTarget.value))} />
        </label>
        <Button type="button" variant="ghost" size="sm" onClick={()=>{setSample(DEFAULT_SAMPLE);setFontSize(36);setLineHeight(DEFAULT_LINE_HEIGHT);}}>Reset</Button>
      </div>
    </div>
    <FontSpecimen key={font.assetId} assetId={font.assetId} sample={sample} fontSize={fontSize} lineHeight={lineHeight} className="min-h-40 shrink-0 rounded-xl border px-6 py-8" />
    <section aria-label="Font details" className="shrink-0 space-y-3 rounded-xl border bg-background p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0"><h2 className="font-semibold">Font details</h2><p className="break-all text-muted-foreground">{font.fileName || "Font file"}</p></div>
        <Button asChild variant="outline" size="sm"><a href={getAssetUrl(font.assetId)} download={font.fileName || "font"}><Download className="size-4"/>Download font</a></Button>
      </div>
      {metadata.length > 0 && <dl className="grid grid-cols-1 gap-x-8 gap-y-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-3">
        {metadata.map(({label,value},index)=><div key={index} className={label === "Copyright" || label === "Embedded license" || label === "License URL" || label === "Metadata" ? "min-w-0 sm:col-span-2 lg:col-span-3" : "min-w-0"}>
          <dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 whitespace-pre-wrap break-words">{value}</dd>
        </div>)}
      </dl>}
      <p className="text-xs text-muted-foreground">License details are embedded metadata, not a verification of permitted use.</p>
    </section>
  </div>;
}
