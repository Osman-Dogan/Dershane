"use client";

import { useEffect, useState } from "react";
import { Calendar } from "lucide-react";
import QuickSearch from "./QuickSearch";
import { getSession, type Session } from "@/lib/session";

function formatTodayTR(): string {
  return new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

export default function Topbar() {
  const [session, setSession] = useState<Session | null>(null);
  const [today, setToday] = useState("");

  useEffect(() => {
    setSession(getSession());
    setToday(formatTodayTR());
  }, []);

  const initials = session?.name
    ? session.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

  return (
    <header className="hidden lg:grid grid-cols-[1fr_auto_1fr] items-center gap-4 bg-card/70 backdrop-blur-md border-b border-border px-8 py-3 sticky top-0 z-30">
      <div />
      <div className="w-full max-w-md justify-self-center">
        <QuickSearch />
      </div>
      <div className="flex items-center gap-5 justify-self-end">
        {today && (
          <span className="flex items-center gap-1.5 text-xs font-medium text-secondary bg-background px-3.5 py-1.5 border border-border rounded-full">
            <Calendar className="w-3.5 h-3.5" />
            {today}
          </span>
        )}
        {session && (
          <div className="flex items-center gap-2.5 bg-card border border-border rounded-full pl-3 pr-1 py-1">
            <span className="text-sm font-medium text-primary">{session.name}</span>
            <div className="w-7.5 h-7.5 bg-primary text-white flex items-center justify-center font-semibold text-xs rounded-full" style={{ width: 30, height: 30 }}>
              {initials}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
