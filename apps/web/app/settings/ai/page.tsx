import type { Metadata } from "next";
import AISettings from "@/components/settings/AISettings";
export const metadata: Metadata = { title: "Intelligence | Swipe" };

export default function AISettingsPage() {
  return <AISettings />;
}
