import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Mandy — personal assistant",
    short_name: "Mandy",
    description: "Your personal assistant: job-search mail, tech news and your day in one calm place.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    categories: ["productivity", "news"],
    background_color: "#f9f8f4",
    theme_color: "#1f5c46",
    shortcuts: [
      { name: "Job mail", short_name: "Job mail", url: "/mail", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Tech news", short_name: "News", url: "/news", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
