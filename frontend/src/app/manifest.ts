import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "UstodAI",
    short_name: "UstodAI",
    description: "Учебные материалы и проверка понимания студенческих работ",
    lang: "ru",
    // Без входа кабинет сам откроет страницу входа
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#0d1d3d",
    theme_color: "#0d1d3d",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
