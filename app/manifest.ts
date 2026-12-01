import type { MetadataRoute } from "next";

// 휴대폰에서 '홈 화면에 추가'하면 앱처럼 열림
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "우리 가계부",
    short_name: "가계부",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f2fb",
    theme_color: "#f4f2fb",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
