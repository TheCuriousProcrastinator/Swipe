import { createElement } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

/** Render the original Markdown without HTML or external image requests. */
export function NoteText({ value, linksActive }: { value: string; linksActive: boolean }) {
  const components: Components = {
    a: ({ children, href }) => linksActive
      ? createElement("a", { href, target: "_blank", rel: "noopener noreferrer" }, children)
      : createElement("span", { className: "underline" }, children),
    img: ({ alt }) => createElement("span", { className: "text-muted-foreground" }, alt ? `[Image: ${alt}]` : "[Image]"),
    input: ({ checked, type }) => type === "checkbox"
      ? createElement("input", { type: "checkbox", checked, disabled: true, readOnly: true })
      : null,
  };
  return createElement(Markdown, { remarkPlugins: [remarkGfm, remarkBreaks], skipHtml: true, components }, value);
}
