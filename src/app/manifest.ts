import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WeCal",
    short_name: "WeCal",
    description: "모임·그룹 특화 공유 캘린더",
    id: "/",
    start_url: "/app",
    display: "standalone",
    background_color: "#F4F6F8",
    theme_color: "#1677FF",
    lang: "ko",
    categories: ["productivity", "lifestyle"],
    icons: [
      {
        src: "/wecal-icon.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/wecal-icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/wecal-icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
