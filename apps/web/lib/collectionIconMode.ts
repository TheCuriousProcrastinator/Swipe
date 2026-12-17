"use client";

import { useSyncExternalStore } from "react";

export type CollectionIconMode = "colors" | "monochrome";
const key = "swipe:collection-icon-mode";
const event = "swipe:collection-icon-mode-changed";
let fallback: CollectionIconMode = "colors";
function read(): CollectionIconMode {
  try { return localStorage.getItem(key) === "monochrome" ? "monochrome" : "colors"; }
  catch { return fallback; }
}
function server(): CollectionIconMode { return "colors"; }
function subscribe(notify: () => void) {
  window.addEventListener(event, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(event, notify);
    window.removeEventListener("storage", notify);
  };
}
export function setCollectionIconMode(mode: CollectionIconMode) {
  fallback = mode;
  try { localStorage.setItem(key, mode); } catch { /* session-only fallback */ }
  window.dispatchEvent(new Event(event));
}
export function useCollectionIconMode() {
  return useSyncExternalStore(subscribe, read, server);
}
