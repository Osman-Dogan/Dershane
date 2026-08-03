"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Calendar,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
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
  { href: "/ogrenci-panel/calisma-programim", label: "Çalışma Programım", icon: Target },
  { href: "/ogrenci-panel/ayarlar", label: "Ayarlar", icon: Settings },
];

const SIDEBAR_COLLAPSE_KEY = "dershane-sidebar-collapsed";
function getStoredCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1";
}

export default function StudentSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [session, setSessionState] = useState<Session | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerClosing, setDrawerClosing] = useState(false);
  const [collapsed, setCollapsed] = useState(getStoredCollapsed);

  const drawerVisible = drawerOpen || drawerClosing;

  function closeDrawer() {
    setDrawerOpen((was) => {
      if (was) {
        setDrawerClosing(true);
        setTimeout(() => setDrawerClosing(false), 200);
      }
      return false;
    });
  }

  function toggleCollapsed() {
    setCollapsed((v) => {
      const next = !v;
      window.localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? "1" : "0");
      return next;
    });
  }

  useEffect(() => {
    closeDrawer();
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
    // bkz. Sidebar.tsx handleLogout — tam sayfa yönlendirme gerekli.
    window.location.href = "/login";
  }

  const initials = session?.name
    ? session.name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()
    : "ÖĞ";

  function renderSidebarBody(isCollapsed: boolean) {
    return (
      <>
        <div className="space-y-4">
          <div className={isCollapsed ? "p-3 border-b border-slate-200 flex justify-center" : "p-4 border-b border-slate-200"}>
            {isCollapsed ? (
              <div className="w-8 h-8 bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0">{initials}</div>
            ) : (
              <>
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
                <button onClick={closeDrawer} className="mt-3 w-full py-1.5 text-xs text-slate-400 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 transition-colors lg:hidden">
                  ✕ Menüyü Kapat
                </button>
              </>
            )}
          </div>

          <nav className="px-2 space-y-0.5 text-xs font-medium">
            {navItems.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={closeDrawer}
                title={isCollapsed ? label : undefined}
                className={
                  isActive(href)
                    ? `flex items-center gap-2.5 py-3 lg:py-2 bg-slate-900 text-white font-bold ${isCollapsed ? "justify-center px-0" : "px-3"}`
                    : `flex items-center gap-2.5 py-3 lg:py-2 text-slate-600 hover:bg-slate-100 transition-colors ${isCollapsed ? "justify-center px-0" : "px-3"}`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>{label}</span>}
              </Link>
            ))}
          </nav>
        </div>

        <div className={isCollapsed ? "p-2 border-t border-slate-200 flex justify-center" : "p-3 border-t border-slate-200"}>
          <button
            onClick={handleLogout}
            title={isCollapsed ? "Çıkış Yap" : undefined}
            className={
              isCollapsed
                ? "p-2 text-slate-600 hover:bg-slate-100 transition-colors"
                : "w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-600 hover:bg-slate-100 transition-colors min-h-[44px]"
            }
          >
            <LogOut className="w-4 h-4" />
            {!isCollapsed && <span>Çıkış Yap</span>}
          </button>
        </div>
      </>
    );
  }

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

      {drawerVisible && (
        <div
          className={`lg:hidden fixed inset-0 bg-slate-900/50 z-50 flex ${drawerOpen ? "animate-modal-overlay" : "animate-fade-out"}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <aside
            className={`w-72 max-w-[85vw] h-full bg-white flex flex-col justify-between select-none overflow-y-auto ${
              drawerOpen ? "animate-drawer-panel-in" : "animate-drawer-panel-out"
            }`}
          >
            <div className="flex items-center justify-end p-2 border-b border-slate-200">
              <button onClick={closeDrawer} className="p-2.5 text-slate-400 hover:text-slate-900" aria-label="Menüyü kapat">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarBody(false)}
          </aside>
        </div>
      )}

      <aside
        className={`hidden lg:flex ${collapsed ? "w-16" : "w-64"} bg-white border-r border-slate-200 flex-col justify-between select-none shrink-0 h-screen sticky top-0 relative transition-[width] duration-200 ease-in-out`}
      >
        <button
          onClick={toggleCollapsed}
          title={collapsed ? "Kenar çubuğunu genişlet" : "Kenar çubuğunu daralt"}
          className="hidden lg:flex absolute -right-3 top-6 w-6 h-6 items-center justify-center bg-white border border-slate-300 text-slate-500 hover:text-slate-900 hover:border-slate-900 transition-colors z-10"
        >
          <ChevronLeft className={`w-3.5 h-3.5 transition-transform duration-200 ${collapsed ? "rotate-180" : ""}`} />
        </button>
        {renderSidebarBody(collapsed)}
      </aside>
    </>
  );
}
