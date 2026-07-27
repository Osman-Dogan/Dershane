"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Calendar,
  CalendarClock,
  CheckSquare,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Target,
  X,
} from "lucide-react";
import { className, getStudents } from "@/lib/data";
import { getSettings, SETTINGS_EVENT, type Settings as AppSettings } from "@/lib/settings";
import { getSession, logout, type Session } from "@/lib/session";
import type { Student } from "@/lib/types";

const navItems = [
  { href: "/ogrenci-panel", label: "Genel Bakış", icon: LayoutDashboard },
  { href: "/ogrenci-panel/ders-programim", label: "Ders Programım", icon: Calendar },
  { href: "/ogrenci-panel/denemelerim", label: "Denemelerim", icon: FileText },
  { href: "/ogrenci-panel/odevlerim", label: "Ödevlerim", icon: CheckSquare },
  { href: "/ogrenci-panel/etutlerim", label: "Etütlerim", icon: CalendarClock },
  { href: "/ogrenci-panel/rehberlik-notlari", label: "Rehberlik Notları", icon: MessageSquare },
  { href: "/ogrenci-panel/calisma-programim", label: "Çalışma Programım", icon: Target },
  { href: "/ogrenci-panel/ayarlar", label: "Ayarlar", icon: Settings },
];

export default function StudentSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [session, setSessionState] = useState<Session | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    getSettings().then(setSettings);
    const s = getSession();
    setSessionState(s);
    if (s?.studentId) {
      getStudents().then((list) => setStudent(list.find((st) => st.id === s.studentId) ?? null));
    }
    const onUpdate = () => getSettings().then(setSettings);
    window.addEventListener(SETTINGS_EVENT, onUpdate);
    return () => window.removeEventListener(SETTINGS_EVENT, onUpdate);
  }, []);

  const isActive = (href: string) => (href === "/ogrenci-panel" ? pathname === href : pathname.startsWith(href));

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  const initials = session?.name
    ? session.name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()
    : "ÖĞ";

  const sidebarBody = (
    <>
      <div className="space-y-4">
        <div className="p-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-slate-900 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">{initials}</div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">{session?.name ?? ""}</div>
              {student && (
                <div className="text-[10px] text-slate-500 font-mono truncate">
                  {className(student.classId)} · #{student.schoolNo}
                </div>
              )}
            </div>
          </div>
          {student?.alan && (
            <div className="mt-2 flex items-center gap-2 text-[10px]">
              <span className="bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-slate-600 font-mono">{student.alan}</span>
            </div>
          )}
          <button onClick={() => setDrawerOpen(false)} className="mt-3 w-full py-1.5 text-xs text-slate-400 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 transition-colors lg:hidden">
            ✕ Menüyü Kapat
          </button>
        </div>

        <nav className="px-2 space-y-0.5 text-xs font-medium">
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setDrawerOpen(false)}
              className={
                isActive(href)
                  ? "flex items-center gap-2.5 px-3 py-3 lg:py-2 bg-slate-900 text-white font-bold"
                  : "flex items-center gap-2.5 px-3 py-3 lg:py-2 text-slate-600 hover:bg-slate-100 transition-colors"
              }
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </div>

      <div className="p-3 border-t border-slate-200">
        <button onClick={handleLogout} className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-600 hover:bg-slate-100 transition-colors min-h-[44px]">
          <LogOut className="w-4 h-4" />
          <span>Çıkış Yap</span>
        </button>
      </div>
    </>
  );

  return (
    <>
      <div className="lg:hidden fixed top-0 inset-x-0 h-14 bg-white border-b border-slate-200 flex items-center justify-between px-2 z-40">
        <button onClick={() => setDrawerOpen(true)} className="p-2.5 text-slate-600 hover:bg-slate-100" aria-label="Menüyü aç">
          <Menu className="w-5 h-5" />
        </button>
        <span className="font-black text-slate-900 tracking-wider text-sm flex items-center gap-1.5">
          <BookOpen className="w-4 h-4" />
          {settings?.kurumAdi || "Dershane"}
        </span>
        <div className="w-8 h-8 bg-slate-900 text-white flex items-center justify-center font-mono font-bold text-xs shrink-0 mr-1">{initials}</div>
      </div>

      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-slate-900/50 z-50 flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <aside className="w-72 max-w-[85vw] h-full bg-white flex flex-col justify-between select-none overflow-y-auto">
            <div className="flex items-center justify-end p-2 border-b border-slate-200">
              <button onClick={() => setDrawerOpen(false)} className="p-2.5 text-slate-400 hover:text-slate-900" aria-label="Menüyü kapat">
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebarBody}
          </aside>
        </div>
      )}

      <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200 flex-col justify-between select-none shrink-0 h-screen sticky top-0">
        {sidebarBody}
      </aside>
    </>
  );
}
