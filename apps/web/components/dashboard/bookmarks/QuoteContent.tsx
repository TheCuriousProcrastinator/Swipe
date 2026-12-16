import { MarkdownReadonly } from "@/components/ui/markdown/markdown-readonly";
import { cn } from "@/lib/utils";
import type { ZBookmarkedText } from "@karakeep/shared/types/bookmarks";
import { quotePresentation } from "@karakeep/shared/swipe/quote";

export function QuoteMark({ className }: { className?: string }) {
  return <span aria-hidden className={cn("select-none font-serif text-5xl font-normal leading-none text-muted-foreground/55", className)}>{"\u201c"}</span>;
}

export function QuoteContent({ content, variant = "gallery" }: { content: ZBookmarkedText; variant?: "gallery" | "list" | "detail" }) {
  const {text, author} = quotePresentation(content.text, content.quoteAuthor);
  const detail = variant === "detail";
  return (
    <figure className={cn("min-w-0", variant === "gallery" && "px-2 pb-3", detail && "px-1 py-4 sm:px-4")}>
      {detail && <QuoteMark className="block h-12 text-7xl" />}
      <blockquote className="m-0 border-0 p-0 [&_p]:before:!content-none [&_p]:after:!content-none">
        <MarkdownReadonly className={cn(
          "max-w-none break-words font-serif font-normal not-italic text-foreground [overflow-wrap:anywhere] prose-p:my-2 prose-p:font-normal prose-p:text-foreground prose-strong:font-normal prose-em:not-italic prose-headings:font-normal prose-blockquote:border-0 prose-blockquote:pl-0 prose-blockquote:not-italic prose-blockquote:before:content-none prose-blockquote:after:content-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
          detail ? "text-2xl leading-[1.55] sm:text-3xl" : variant === "list" ? "text-base leading-snug [&>*]:!my-0" : "text-xl leading-[1.45]",
        )}>{text}</MarkdownReadonly>
      </blockquote>
      {author && <figcaption className={cn("break-words text-sm font-normal text-muted-foreground", detail ? "mt-6" : variant === "list" ? "mt-1" : "mt-3")}>{author}</figcaption>}
    </figure>
  );
}
