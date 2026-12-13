"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

const STORAGE_KEY = "swipe:sidebar-collapsed";

const SidebarContext = createContext<{
  collapsed: boolean;
  ready: boolean;
  toggle: () => void;
} | null>(null);

export function SidebarStateProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "true");
    } catch {
      // Sidebar remains usable without local storage.
    }
    setReady(true);
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Persistence is optional.
    }
  };

  return (
    <SidebarContext.Provider value={{ collapsed, ready, toggle }}>
      {children}
    </SidebarContext.Provider>
  );
}

const TRANSITION =
  "transition-[width] [transition-duration:220ms] ease-in-out motion-reduce:transition-none";

export function DesktopSidebarHeader({
  children,
}: {
  children: ReactNode;
}) {
  const state = useContext(SidebarContext);
  const collapsed = state?.collapsed ?? false;
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <div
      className={cn(
        "hidden shrink-0 items-center gap-3 sm:flex",
        collapsed ? "w-32" : "w-48 xl:w-52",
        state?.ready && TRANSITION,
      )}
    >
      {children}
      {state && (
        <Button
          type="button"
          variant="ghost"
          size="none"
          aria-label={label}
          aria-expanded={!collapsed}
          aria-controls="swipe-desktop-sidebar"
          title={label}
          className="size-8 shrink-0 p-0 text-muted-foreground"
          onClick={state.toggle}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-4" />
          ) : (
            <PanelLeftClose className="size-4" />
          )}
        </Button>
      )}
    </div>
  );
}

export default function CollapsibleDesktopSidebar({
  children,
}: {
  children: ReactNode;
}) {
  const state = useContext(SidebarContext);
  const collapsed = state?.collapsed ?? false;

  return (
    <div
      id="swipe-desktop-sidebar"
      inert={collapsed}
      aria-hidden={collapsed}
      className={cn(
        "hidden h-full shrink-0 overflow-hidden sm:block",
        collapsed ? "w-0" : "w-52 xl:w-56",
        state?.ready && TRANSITION,
      )}
    >
      <div className="h-full w-52 xl:w-56">
        {children}
      </div>
    </div>
  );
}
