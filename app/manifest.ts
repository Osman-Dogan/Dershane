import type { MetadataRoute } from "next";

// Next.js bu dosyayı otomatik olarak /manifest.webmanifest'te servis eder ve
// <link rel="manifest"> etiketini kendisi ekler — layout.tsx'te elle bağlantı
// vermeye gerek yok.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dershane — Rehberlik & Takip Sistemi",
    short_name: "Dershane",
    description: "Dershane Rehberlik & Takip Sistemi",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0f172a",
    icons: [
      { src: "/pwa/icon-192", sizes: "192x192", type: "image/png" },
      { src: "/pwa/icon-512", sizes: "512x512", type: "image/png" },
      { src: "/pwa/icon-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
