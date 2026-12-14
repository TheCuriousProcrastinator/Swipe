import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Swipe",
    short_name: "Swipe",
    description:
      "Your personal library of creative inspiration.",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    icons: [
      {
        src: "/icons/logo-16.png?v=swipe1",
        sizes: "16x16",
        type: "image/png",
      },
      {
        src: "/icons/logo-48.png?v=swipe1",
        sizes: "48x48",
        type: "image/png",
      },
      {
        src: "/icons/logo-128.png?v=swipe1",
        sizes: "128x128",
        type: "image/png",
      },
      {
        src: "/icons/logo-192.png?v=swipe1",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/logo-512.png?v=swipe1",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
