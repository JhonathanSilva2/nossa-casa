import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nossa Casa",
    short_name: "Nossa Casa",
    description:
      "Controle financeiro compartilhado baseado em baldes, custódia e conciliação.",
    start_url: "/",
    display: "standalone",
    background_color: "#0C0F14",
    theme_color: "#059669",
    orientation: "portrait",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
