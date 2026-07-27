"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Calendar,
  CalendarClock,
  CalendarRange,
  CheckSquare,
  ChevronDown,
  Edit3,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  NotebookTabs,
  Plus,
  Settings,
  UserCog,
  Users,
  X,
} from "lucide-react";
import QuickSearch from "./QuickSearch";
import NewTermWizard from "./NewTermWizard";
import {
  ACADEMIC_YEAR_EVENT,
  DEFAULT_YEAR,
  getActiveYear,
  getYears,
  setActiveYear,
} from "@/lib/academic-year";
import { getSettings, SETTINGS_EVENT, type Settings as AppSettings } from "@/lib/settings";
import { getSession, logout, type Session } from "@/lib/session";
import { getAccess, ROLE_LABELS, type FeatureKey } from "@/lib/permissions";
import { TEACHERS_EVENT } from "@/lib/teachers";
import { DERS_PROGRAMI_EVENT } from "@/lib/ders-programi";

const navItems: { href: string; label: string; icon: typeof Calendar; feature: FeatureKey }[] = [
  { href: "/panel", label: "Genel Bakış", icon: LayoutDashboard, feature: "panel" },
  { href: "/sinavlar", label: "Denemeler", icon: GraduationCap, feature: "denemeler" },
  { href: "/yazililar", label: "Yazılılar", icon: Edit3, feature: "yazililar" },
  { href: "/odevler", label: "Ödev Yönetimi", icon: CheckSquare, feature: "odevler" },
  { href: "/etutler", label: "Etütler", icon: CalendarClock, feature: "etutler" },
  { href: "/ders-programi", label: "Ders Programı", icon: Calendar, feature: "dersProgrami" },
  { href: "/ogrenci-programi", label: "Öğrenci Programı", icon: NotebookTabs, feature: "ogrenciProfil" },
  { href: "/ogretmenler", label: "Öğretmenler", icon: UserCog, feature: "ogretmenler" },
  { href: "/siniflar", label: "Sınıflar", icon: Users, feature: "siniflar" },
  { href: "/ayarlar", label: "Ayarlar", icon: Settings, feature: "ayarlar" },
];

function YearSwitcher({ canStartTerm }: { canStartTerm: boolean }) {
  const [years, setYears] = useState<string[]>([DEFAULT_YEAR]);
  const [active, setActive] = useState(DEFAULT_YEAR);
  const [open, setOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);

  useEffect(() => {
    async function load() {
      const y = await getYears();
      setYears(y);
      setActive(getActiveYear());
    }
    load();
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    return () => window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
  }, []);

  async function selectYear(y: string) {
    await setActiveYear(y);
    setOpen(false);
  }

  return (
    <div className="relative px-3">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-2.5 py-1.5 bg-white border border-slate-300 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
      >
        <span className="flex items-center gap-2">
          <CalendarRange className="w-3.5 h-3.5 text-slate-500" />
          <span className="font-mono font-semibold">{active}</span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-3 right-3 mt-1 bg-white border border-slate-300 z-20 text-xs animate-dropdown-in">
            <div className="max-h-40 overflow-y-auto">
              {[...years]
                .sort()
                .reverse()
                .map((y) => (
                  <button
                    key={y}
                    onClick={() => selectYear(y)}
                    className={
                      y === active
                        ? "w-full text-left px-2.5 py-1.5 font-mono bg-slate-900 text-white font-bold"
                        : "w-full text-left px-2.5 py-1.5 font-mono text-slate-700 hover:bg-slate-100"
                    }
                  >
                    {y}
                    {y === DEFAULT_YEAR && <span className="opacity-60"> (mevcut)</span>}
                  </button>
                ))}
            </div>
            {canStartTerm && (
              <div className="border-t border-slate-200 p-2">
                <button
                  onClick={() => {
                    setOpen(false);
                    setWizardOpen(true);
                  }}
                  className="w-full flex items-center gap-1.5 px-2 py-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Yeni Eğitim Yılı Ekle</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}

      <NewTermWizard open={wizardOpen} onClose={() => setWizardOpen(false)} />
    </div>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [session, setSessionState] = useState<Session | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [visibleFeatures, setVisibleFeatures] = useState<Set<FeatureKey>>(new Set());
  const [canStartTerm, setCanStartTerm] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    getSettings().then(setSettings);
    setSessionState(getSession());
    async function computeAccess() {
      const levels = await Promise.all(navItems.map((item) => getAccess(item.feature)));
      setVisibleFeatures(new Set(navItems.filter((_, i) => levels[i] !== "none").map((item) => item.feature)));
      setCanStartTerm((await getAccess("yeniDonem")) === "full");
    }
    computeAccess();
    const onUpdate = () => getSettings().then(setSettings);
    const onAccessChange = () => {
      setSessionState(getSession());
      computeAccess();
    };
    window.addEventListener(SETTINGS_EVENT, onUpdate);
    window.addEventListener(TEACHERS_EVENT, onAccessChange);
    window.addEventListener(DERS_PROGRAMI_EVENT, onAccessChange);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, onUpdate);
      window.removeEventListener(TEACHERS_EVENT, onAccessChange);
      window.removeEventListener(DERS_PROGRAMI_EVENT, onAccessChange);
    };
  }, []);

  // /ogrenci-programi, ogrenciProfil özelliğini paylaşır ("own" seviyesiyle bir
  // öğretmen de görür) ama araç yalnızca rehber/yönetici rolüne açık — ölü bir
  // bağlantı göstermemek için burada ayrıca gizleniyor.
  const visibleNavItems = navItems.filter(
    (item) =>
      visibleFeatures.has(item.feature) &&
      (item.href !== "/ogrenci-programi" || session?.role === "rehber" || session?.role === "yonetici")
  );
  const roleLabel =
    session?.role === "admin"
      ? "Sistem Yöneticisi"
      : session?.role === "ogrenci"
        ? "Öğrenci"
        : session
          ? ROLE_LABELS[session.role]
          : "";

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  const initials = session?.name
    ? session.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "ÖA";

  const sidebarBody = (
    <>
      <div className="space-y-4">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              {settings?.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={settings.logo} alt="Kurum logosu" className="h-6 w-auto max-w-[120px] object-contain" />
              ) : (
                <span className="font-black text-slate-900 tracking-wider">
                  {settings?.kurumAdi || "Dershane"}
                </span>
              )}
              <span className="text-[10px] bg-slate-100 border border-slate-200 text-slate-600 px-1 font-mono">v1.0</span>
            </div>
            <p className="text-[11px] text-slate-500 truncate max-w-[220px]">
              {settings?.logo && settings?.kurumAdi ? settings.kurumAdi : "Rehberlik & Takip Sistemi"}
            </p>
          </div>
        </div>

        <YearSwitcher canStartTerm={canStartTerm} />

        <div className="px-3">
          <QuickSearch />
        </div>

        <nav className="px-2 space-y-0.5 text-xs font-medium">
          {visibleNavItems.map(({ href, label, icon: Icon }) => (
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

      <div className="p-3 border-t border-slate-200 space-y-3 bg-slate-50/50">
        <div className="p-2.5 bg-white border border-slate-200 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono text-slate-500 uppercase">Abonelik Planı</span>
            <span className="bg-amber-50 text-amber-700 border border-amber-200 text-[10px] px-1 font-mono font-bold">Pro</span>
          </div>
          <div>
            <div className="flex justify-between font-mono text-[11px] mb-1">
              <span className="text-slate-700 font-bold">42 / 100</span>
              <span className="text-slate-500">Öğrenci Kayıtlı</span>
            </div>
            <div className="w-full bg-slate-100 h-1.5 border border-slate-200">
              <div className="bg-slate-900 h-full" style={{ width: "42%" }}></div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 px-1">
          <div className="w-7 h-7 bg-slate-900 text-white flex items-center justify-center font-mono font-bold text-xs shrink-0">{initials}</div>
          <div className="flex-1 overflow-hidden">
            <div className="text-xs font-bold text-slate-900 truncate">{session?.name ?? ""}</div>
            <div className="text-[10px] text-slate-500 truncate">{roleLabel}</div>
          </div>
          <button onClick={handleLogout} title="Çıkış Yap" className="text-slate-400 hover:text-red-600 p-2 -m-1 shrink-0">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Mobil/tablet üst başlık çubuğu */}
      <div className="lg:hidden fixed top-0 inset-x-0 h-14 bg-white border-b border-slate-200 flex items-center justify-between px-2 z-40">
        <button
          onClick={() => setDrawerOpen(true)}
          className="p-2.5 text-slate-600 hover:bg-slate-100"
          aria-label="Menüyü aç"
        >
          <Menu className="w-5 h-5" />
        </button>
        <span className="font-black text-slate-900 tracking-wider text-sm">
          {settings?.kurumAdi || "Dershane"}
        </span>
        <div className="w-8 h-8 bg-slate-900 text-white flex items-center justify-center font-mono font-bold text-xs shrink-0 mr-1">
          {initials}
        </div>
      </div>

      {/* Mobil/tablet drawer */}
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

      {/* Masaüstü sidebar — değişiklik yok */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200 flex-col justify-between select-none shrink-0">
        {sidebarBody}
      </aside>
    </>
  );
}
