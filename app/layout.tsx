import type { Metadata, Viewport } from "next";
import "./globals.css";
import RegisterServiceWorker from "@/components/layout/RegisterServiceWorker";

export const metadata: Metadata = {
  title: "Dershane — Rehberlik Paneli",
  description: "Dershane Rehberlik & Takip Sistemi",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Dershane",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="bg-slate-50 text-slate-900">
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
