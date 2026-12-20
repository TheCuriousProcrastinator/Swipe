import { captureVideoFrame } from "./captureVideoFrame";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@karakeep/shared-react/trpc";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "@/lib/i18n/client";

import { BookmarkTypes, ZBookmark } from "@karakeep/shared/types/bookmarks";
import { getAssetUrl } from "@karakeep/shared/utils/assetUtils";

import { IconTooltip } from "./IconControl";
import ImagePreview from "./ImagePreview";
import FontPreview from "./FontPreview";
import UnavailableViewOption from "./UnavailableViewOption";

// 20 MB
const BIG_FILE_SIZE = 20 * 1024 * 1024;

function PDFContentSection({
  bookmark,
  toolbarSlot,
}: {
  bookmark: ZBookmark;
  toolbarSlot?: HTMLElement | null;
}) {
  if (bookmark.content.type != BookmarkTypes.ASSET) {
    throw new Error("Invalid content type");
  }
  const { t } = useTranslation();

  const initialSection = useMemo(() => {
    if (bookmark.content.type != BookmarkTypes.ASSET) {
      throw new Error("Invalid content type");
    }

    const screenshot = bookmark.assets.find(
      (item) => item.assetType === "assetScreenshot",
    );
    const bigSize =
      bookmark.content.size && bookmark.content.size > BIG_FILE_SIZE;
    if (bigSize && screenshot) {
      return "screenshot";
    }
    return "pdf";
  }, [bookmark]);
  const [section, setSection] = useState(initialSection);

  const screenshot = bookmark.assets.find(
    (r) => r.assetType === "assetScreenshot",
  )?.id;

  const content =
    section === "screenshot" && screenshot ? (
      <div className="relative h-full min-w-full">
        <Image
          alt="screenshot"
          src={getAssetUrl(screenshot)}
          fill={true}
          unoptimized
          className="object-contain"
        />
      </div>
    ) : (
      <embed
        title={bookmark.content.assetId}
        type="application/pdf"
        className="h-full w-full"
        src={getAssetUrl(bookmark.content.assetId)}
      />
    );

  const viewSelect = (
    <Select onValueChange={setSection} value={section}>
      <IconTooltip label={t("preview.change_view")} side="bottom">
        <SelectTrigger
          aria-label={t("preview.change_view")}
          className="h-8 w-fit max-sm:h-11 [&_[data-view-reason]]:hidden [@media(pointer:coarse)]:h-11"
        >
          <SelectValue />
        </SelectTrigger>
      </IconTooltip>
      <SelectContent>
        <SelectGroup>
          {screenshot ? (
            <SelectItem value="screenshot">{t("common.screenshot")}</SelectItem>
          ) : (
            <UnavailableViewOption
              value="screenshot"
              label={t("common.screenshot")}
              reason={t("preview.unavailable_view.no_screenshot")}
            />
          )}
          <SelectItem value="pdf">PDF</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  );

  return (
    <div className="flex h-full flex-col items-center gap-2">
      {toolbarSlot ? (
        createPortal(viewSelect, toolbarSlot)
      ) : (
        <div className="flex w-full items-center justify-center gap-4">
          {viewSelect}
        </div>
      )}
      {content}
    </div>
  );
}

function ImageContentSection({ bookmark }: { bookmark: ZBookmark }) {
  if (bookmark.content.type !== BookmarkTypes.ASSET) {
    throw new Error("Invalid content type");
  }

  return (
    <ImagePreview
      key={bookmark.content.assetId}
      src={getAssetUrl(bookmark.content.assetId)}
      alt={bookmark.title || bookmark.content.fileName || "Saved image"}
    />
  );
}

export function AssetContentSection({
  bookmark,
  toolbarSlot,
}: {
  bookmark: ZBookmark;
  /** Where the view controls go. Without one, they take a row of their own. */
  toolbarSlot?: HTMLElement | null;
}) {
  if (bookmark.content.type != BookmarkTypes.ASSET) {
    throw new Error("Invalid content type");
  }
  switch (bookmark.content.assetType) {
    case "video":
      return <VideoContentSection key={bookmark.content.assetId} bookmark={bookmark} toolbarSlot={toolbarSlot} />;
    case "font":
      return <FontPreview key={bookmark.content.assetId} font={bookmark.content} />;
    case "image":
      return <ImageContentSection bookmark={bookmark} />;
    case "pdf":
      return (
        <PDFContentSection bookmark={bookmark} toolbarSlot={toolbarSlot} />
      );
    default:
      return <div>Unsupported asset type</div>;
  }
}

function VideoContentSection({bookmark,toolbarSlot}:{bookmark:ZBookmark;toolbarSlot?:HTMLElement|null}) {
  const player=useRef<HTMLVideoElement>(null), file=useRef<HTMLInputElement>(null);
  const api=useTRPC(), client=useQueryClient();
  const [ready,setReady]=useState(false), [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const cover=bookmark.assets.find(a=>a.assetType==="assetScreenshot")?.id??null;
  const [updated,setUpdated]=useState<string|null>(null);
  const mutation=useMutation(api.assets.setVideoCover.mutationOptions());
  async function change(choice:{kind:"frame";time:number}|{kind:"reset"}|{kind:"image";data:string}) {
    if(lock.current) return;
    lock.current=true; setBusy(true);
    try {
      const result=await mutation.mutateAsync({bookmarkId:bookmark.id,expectedCoverId:updated??cover,choice});
      setUpdated(result.id);
      await client.invalidateQueries(api.bookmarks.pathFilter());
      toast.success("Thumbnail updated");
    } catch(e) { toast.error(e instanceof Error?e.message:"Thumbnail update failed"); }
    finally {lock.current=false;setBusy(false);}
  }
  if(bookmark.content.type!==BookmarkTypes.ASSET) return null;
  const controls=<><DropdownMenu><DropdownMenuTrigger asChild><button type="button" disabled={busy} className="rounded border px-3 py-1 text-sm">{busy?"Updating thumbnail…":"Thumbnail"}</button></DropdownMenuTrigger><DropdownMenuContent align="end">
    <DropdownMenuItem disabled={!ready||busy} onSelect={()=>{const v=player.current;if(v){try{void change({kind:"image",data:captureVideoFrame(v,document.createElement("canvas"))});}catch(e){toast.error(e instanceof Error?e.message:"Unable to capture frame");}}}}>Use current frame</DropdownMenuItem>
    <DropdownMenuItem disabled={busy} onSelect={()=>file.current?.click()}>Upload image</DropdownMenuItem>
    <DropdownMenuItem disabled={busy} onSelect={()=>void change({kind:"reset"})}>Reset to automatic</DropdownMenuItem>
  </DropdownMenuContent></DropdownMenu><input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={async e=>{const f=e.target.files?.[0];e.target.value="";if(!f)return;if(f.size>5*1024*1024){toast.error("Choose an image under 5 MiB");return;}try{const bytes=new Uint8Array(await f.arrayBuffer());let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));await change({kind:"image",data:btoa(binary)});}catch{toast.error("Unable to read image");}}}/></>;
  return <div className="flex h-full w-full min-h-0 flex-col items-center gap-2">{toolbarSlot?createPortal(controls,toolbarSlot):controls}<video ref={player} controls playsInline preload="metadata" onLoadedData={()=>setReady(true)} onSeeking={()=>setReady(false)} onSeeked={()=>setReady(true)} onEmptied={()=>setReady(false)} onError={()=>setReady(false)} poster={updated||cover?getAssetUrl((updated??cover)!):undefined} src={getAssetUrl(bookmark.content.assetId)} className="min-h-0 w-full flex-1 object-contain"/></div>;
}
