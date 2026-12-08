import type { MetadataRoute } from "next";

// Lets people add Lacrosse HQ to their home screen and open the game sheet like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lacrosse HQ Game Sheet",
    short_name: "DHQ Book",
    description: "Keep the game sheet for your lacrosse games: one tap per goal, assist or save, live for everyone.",
    start_url: "/book",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#060a1f",
    theme_color: "#060a1f",
    icons: [
      { src: "/app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
