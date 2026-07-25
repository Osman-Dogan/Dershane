import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dershane — Rehberlik Paneli",
  description: "Dershane Rehberlik & Takip Sistemi",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
