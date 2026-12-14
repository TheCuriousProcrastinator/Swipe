"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { canStickContextualHeader } from "./contextualHeaderPolicy";

// The dashboard's main element is the desktop scroll container. The global
// header sits outside it. Match the normal 1rem inset (py-5 minus my-1).
export default function ContextualHeader({ children, inlineSearch = false, className }: {
  children: ReactNode;
  inlineSearch?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    const main = element?.closest("main");
    if (!element || !main) return;
    const previousPadding = main.style.scrollPaddingTop;
    let frame = 0;
    const update = () => {
      const rowHeight = element.getBoundingClientRect().height;
      const sticky = canStickContextualHeader(window.innerWidth, window.innerHeight, rowHeight, inlineSearch);
      element.dataset.sticky = String(sticky);
      const inset = sticky ? Number.parseFloat(getComputedStyle(element).top) || 0 : 0;
      element.dataset.stuck = String(sticky && main.scrollTop > 0 && element.getBoundingClientRect().top <= main.getBoundingClientRect().top + inset + 1);
      main.style.scrollPaddingTop = sticky ? `${Math.ceil(rowHeight + inset) + 8}px` : previousPadding;
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    observer.observe(main);
    main.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      main.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      main.style.scrollPaddingTop = previousPadding;
      delete element.dataset.sticky;
      delete element.dataset.stuck;
    };
  }, [inlineSearch]);
  return (
    <div ref={ref} className={cn("-mx-4 -my-1 border-b border-transparent bg-background px-4 py-1 sm:-mx-6 sm:px-6 xl:-mx-8 xl:px-8 data-[sticky=true]:sticky data-[sticky=true]:top-4 data-[sticky=true]:z-30 data-[sticky=true]:before:pointer-events-none data-[sticky=true]:before:absolute data-[sticky=true]:before:inset-x-0 data-[sticky=true]:before:bottom-full data-[sticky=true]:before:h-4 data-[sticky=true]:before:bg-background data-[stuck=true]:border-border/60", className)}>
      {children}
    </div>
  );
}
