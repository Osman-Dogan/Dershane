import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import RegisterServiceWorker from "@/components/layout/RegisterServiceWorker";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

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
    <html lang="tr" className={inter.variable}>
      <body className="bg-background text-primary">
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
