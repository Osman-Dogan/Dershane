"use client";

import Link from "next/link";
import { ShieldOff } from "lucide-react";

export default function AccessDenied() {
  return (
    <div className="bg-white border border-slate-200 p-10 text-center space-y-3">
      <ShieldOff className="w-8 h-8 mx-auto text-slate-400" />
      <p className="text-sm font-bold text-slate-900 uppercase tracking-wider">Erişim Engellendi</p>
      <p className="text-xs text-slate-500">Bu sayfaya erişim yetkiniz yok.</p>
      <Link
        href="/panel"
        className="inline-block px-4 py-2 bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
      >
        Genel Bakışa Dön
      </Link>
    </div>
  );
}
