import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WeCal",
    short_name: "WeCal",
    description: "모임·그룹 특화 공유 캘린더",
    start_url: "/app",
    display: "standalone",
    background_color: "#F4F6F8",
    theme_color: "#1677FF",
    lang: "ko",
    icons: [
      {
        src: "/wecal-icon.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/wecal-icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
