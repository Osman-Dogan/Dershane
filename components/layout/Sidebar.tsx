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
  ChevronLeft,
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
        className="w-full flex items-center justify-between px-3 py-1.5 bg-card border border-border text-xs text-primary hover:bg-slate-50 transition-colors rounded-xl"
      >
        <span className="flex items-center gap-2">
          <CalendarRange className="w-3.5 h-3.5 text-secondary" />
          <span className="font-mono font-semibold">{active}</span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-secondary transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-3 right-3 mt-1 bg-card border border-border shadow-medium z-20 text-xs animate-dropdown-in rounded-xl overflow-hidden">
            <div className="max-h-40 overflow-y-auto p-1">
              {[...years]
                .sort()
                .reverse()
                .map((y) => (
                  <button
                    key={y}
                    onClick={() => selectYear(y)}
                    className={
                      y === active
                        ? "w-full text-left px-2.5 py-1.5 font-mono bg-olive text-white font-bold rounded-lg"
                        : "w-full text-left px-2.5 py-1.5 font-mono text-primary hover:bg-slate-100 rounded-lg"
                    }
                  >
                    {y}
                    {y === DEFAULT_YEAR && <span className="opacity-60"> (mevcut)</span>}
                  </button>
                ))}
            </div>
            {canStartTerm && (
              <div className="border-t border-border p-2">
                <button
                  onClick={() => {
                    setOpen(false);
                    setWizardOpen(true);
                  }}
                  className="w-full flex items-center gap-1.5 px-2 py-1 text-secondary hover:bg-slate-100 hover:text-primary rounded-lg"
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

const SIDEBAR_COLLAPSE_KEY = "dershane-sidebar-collapsed";
function getStoredCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1";
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [session, setSessionState] = useState<Session | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerClosing, setDrawerClosing] = useState(false);
  const [collapsed, setCollapsed] = useState(getStoredCollapsed);
  const [visibleFeatures, setVisibleFeatures] = useState<Set<FeatureKey>>(new Set());
  const [canStartTerm, setCanStartTerm] = useState(false);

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

  const isBireyselKoc = session?.accountType === "bireysel_kocluk";

  // /ogrenci-programi, ogrenciProfil özelliğini paylaşır ("own" seviyesiyle bir
  // öğretmen de görür) ama araç yalnızca rehber/yönetici rolüne açık — ölü bir
  // bağlantı göstermemek için burada ayrıca gizleniyor. Bireysel koç
  // hesabında "Öğretmenler" de tamamen gizli (tek kişilik hesap — bkz.
  // Bireysel_Koc_Sayfa_Gorunurluk_Duzeltme talimatı).
  const visibleNavItems = navItems
    .filter(
      (item) =>
        visibleFeatures.has(item.feature) &&
        (item.href !== "/ogrenci-programi" || session?.role === "rehber" || session?.role === "yonetici") &&
        (item.href !== "/ogretmenler" || !isBireyselKoc)
    )
    .map((item) => {
      if (!isBireyselKoc) return item;
      if (item.href === "/ders-programi") return { ...item, label: "Kişisel Program" };
      if (item.href === "/siniflar") return { ...item, label: "Öğrencilerim" };
      return item;
    });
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
    // router.push yerine tam sayfa yönlendirme: client-side navigasyon,
    // lib/*.ts'teki modül-seviyesi TTL önbellekleri (getClasses/getStudents/
    // getAccess vb.) ve middleware'in roleCache'ini temizlemiyordu — kullanıcı
    // çıkış yaptıktan sonra panelde kalıyor gibi görünüyordu, F5 atınca
    // düzeliyordu çünkü sayfa yenilenince bu önbellekler sıfırlanıyordu.
    window.location.href = "/login";
  }

  const initials = session?.name
    ? session.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "ÖA";

  function renderSidebarBody(isCollapsed: boolean) {
    return (
      <>
        <div className="space-y-4">
          <div className={isCollapsed ? "p-3 flex justify-center" : "p-4 flex items-center justify-between"}>
            {isCollapsed ? (
              <div className="w-8 h-8 bg-primary text-white flex items-center justify-center font-bold text-xs shrink-0 rounded-[10px]">
                {initials}
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2">
                  {settings?.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={settings.logo} alt="Kurum logosu" className="h-6 w-auto max-w-[120px] object-contain" />
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-primary text-white flex items-center justify-center font-bold text-sm shrink-0 rounded-[10px]">
                        {(settings?.kurumAdi || "Dershane").charAt(0).toUpperCase()}
                      </div>
                      <span className="font-bold text-primary tracking-tight text-[1.05rem]">
                        {settings?.kurumAdi || "Dershane"}
                      </span>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-secondary truncate max-w-[220px] mt-0.5 font-medium">
                  Rehberlik & Takip Sistemi
                </p>
              </div>
            )}
          </div>

          {!isCollapsed && <YearSwitcher canStartTerm={canStartTerm} />}

          <div className={isCollapsed ? "px-2" : "px-3"}>
            <QuickSearch compact={isCollapsed} />
          </div>

          <nav className="px-2 space-y-0.5 text-xs font-medium">
            {visibleNavItems.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={closeDrawer}
                title={isCollapsed ? label : undefined}
                className={
                  isActive(href)
                    ? `relative flex items-center gap-2.5 py-2.5 lg:py-2 bg-slate-100 text-primary font-semibold rounded-[14px] ${isCollapsed ? "justify-center px-0" : "px-3"}`
                    : `relative flex items-center gap-2.5 py-2.5 lg:py-2 text-secondary hover:bg-slate-100 hover:text-primary transition-colors rounded-[14px] ${isCollapsed ? "justify-center px-0" : "px-3"}`
                }
              >
                {isActive(href) && <span className="absolute left-0 top-[10%] h-[80%] w-[3px] bg-teal rounded-r" />}
                <Icon className={`w-4 h-4 shrink-0 ${isActive(href) ? "text-teal" : ""}`} />
                {!isCollapsed && <span>{label}</span>}
              </Link>
            ))}
          </nav>
        </div>

        <div className={isCollapsed ? "p-2 border-t border-border flex justify-center" : "p-3 border-t border-border space-y-3"}>
          {isCollapsed ? (
            <button onClick={handleLogout} title="Çıkış Yap" className="text-secondary hover:text-bordo p-2">
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 bg-primary text-white flex items-center justify-center font-semibold text-sm shrink-0 rounded-xl">{initials}</div>
                <div className="flex-1 overflow-hidden">
                  <div className="text-sm font-semibold text-primary truncate">{session?.name ?? ""}</div>
                  <div className="text-xs text-secondary truncate">{roleLabel}</div>
                </div>
                <button onClick={handleLogout} title="Çıkış Yap" className="text-secondary hover:text-bordo p-2 -m-1 shrink-0">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {/* Mobil/tablet üst başlık çubuğu */}
      <div className="lg:hidden fixed top-0 inset-x-0 h-14 bg-card/70 backdrop-blur-md border-b border-border flex items-center justify-between px-2 z-40">
        <button
          onClick={() => setDrawerOpen(true)}
          className="p-2.5 text-primary hover:bg-slate-100 rounded-full"
          aria-label="Menüyü aç"
        >
          <Menu className="w-5 h-5" />
        </button>
        <span className="font-bold text-primary tracking-tight text-sm">
          {settings?.kurumAdi || "Dershane"}
        </span>
        <div className="w-8 h-8 bg-primary text-white flex items-center justify-center font-bold text-xs shrink-0 mr-1 rounded-[10px]">
          {initials}
        </div>
      </div>

      {/* Mobil/tablet drawer — kapanışta da açılış gibi yumuşak bir geçiş
          olsun diye drawerClosing süresince mount'lu tutulup "out" animasyonu
          oynatılıyor (bkz. closeDrawer / drawerVisible). */}
      {drawerVisible && (
        <div
          className={`lg:hidden fixed inset-0 bg-slate-900/50 z-50 flex ${drawerOpen ? "animate-modal-overlay" : "animate-fade-out"}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <aside
            className={`w-72 max-w-[85vw] h-full bg-card flex flex-col justify-between select-none overflow-y-auto ${
              drawerOpen ? "animate-drawer-panel-in" : "animate-drawer-panel-out"
            }`}
          >
            <div className="flex items-center justify-end p-2 border-b border-border">
              <button onClick={closeDrawer} className="p-2.5 text-secondary hover:text-primary rounded-full hover:bg-slate-100" aria-label="Menüyü kapat">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarBody(false)}
          </aside>
        </div>
      )}

      {/* Masaüstü sidebar — daraltılabilir: içerik alanını genişletmek için
          w-64 ↔ w-16 arası genişlik geçişli, tercih localStorage'da saklanır. */}
      <aside
        className={`hidden lg:flex ${collapsed ? "w-16" : "w-64"} bg-card border-r border-border flex-col justify-between select-none shrink-0 relative transition-[width] duration-200 ease-in-out`}
      >
        <button
          onClick={toggleCollapsed}
          title={collapsed ? "Kenar çubuğunu genişlet" : "Kenar çubuğunu daralt"}
          className="hidden lg:flex absolute -right-3 top-6 w-6 h-6 items-center justify-center bg-card border border-border rounded-full text-secondary hover:text-primary hover:border-primary transition-colors z-10 shadow-soft"
        >
          <ChevronLeft className={`w-3.5 h-3.5 transition-transform duration-200 ${collapsed ? "rotate-180" : ""}`} />
        </button>
        {renderSidebarBody(collapsed)}
      </aside>
    </>
  );
}
