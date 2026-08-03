"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  Building2,
  Clock,
  CreditCard,
  Download,
  Mail,
  MapPin,
  Phone,
  Save,
  Shield,
} from "lucide-react";
import { DEFAULT_SETTINGS, getSettings, saveSettings, type Settings } from "@/lib/settings";
import { getLessonHours, LESSON_HOURS_EVENT, saveLessonHours, type LessonHour } from "@/lib/lesson-hours";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import Toast from "@/components/ui/Toast";
import { usePageAccess } from "@/lib/use-access";

type Category = "general" | "schedule" | "notifications" | "security" | "billing";

const CATEGORIES: { id: Category; label: string; icon: typeof Building2 }[] = [
  { id: "general", label: "Kurum", icon: Building2 },
  { id: "schedule", label: "Ders Saatleri", icon: Clock },
  { id: "notifications", label: "Bildirimler", icon: Bell },
  { id: "security", label: "Güvenlik & Yedekleme", icon: Shield },
  { id: "billing", label: "Abonelik & Fatura", icon: CreditCard },
];

const invoices = [
  { ay: "Haziran 2026", tutar: "₺ 699", durum: "Ödendi" },
  { ay: "Mayıs 2026", tutar: "₺ 699", durum: "Ödendi" },
  { ay: "Nisan 2026", tutar: "₺ 699", durum: "Ödendi" },
];

const contactInfo = {
  phone: "+90 312 555 44 33",
  email: "info@dershane.com.tr",
  address: "Çankaya / Ankara, Türkiye",
};

function Toggle({ active, onChange }: { active: boolean; onChange: () => void }) {
  return (
    <button
      onClick={onChange}
      className={`w-11 h-6 rounded-full relative transition-colors shrink-0 ${active ? "bg-primary" : "bg-background border border-border"}`}
    >
      <span
        className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${active ? "translate-x-[22px]" : "translate-x-0.5"}`}
      />
    </button>
  );
}

export default function AyarlarPage() {
  const acc = usePageAccess("ayarlar");
  const [tab, setTab] = useState<Category>("general");

  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [kurumAdi, setKurumAdi] = useState("");
  const [telefon, setTelefon] = useState("");
  const [eposta, setEposta] = useState("");
  const [adres, setAdres] = useState("");
  const [toast, setToast] = useState("");

  const [lessonHours, setLessonHours] = useState<LessonHour[]>([]);

  const [notifSms, setNotifSms] = useState(true);
  const [notifEmail, setNotifEmail] = useState(true);
  const [notifPush, setNotifPush] = useState(false);
  const [notifWeekly, setNotifWeekly] = useState(true);
  const [twoFA, setTwoFA] = useState(false);
  const [backupFreq, setBackupFreq] = useState("weekly");

  const [contactOpen, setContactOpen] = useState(false);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setKurumAdi(s.kurumAdi);
      setTelefon(s.telefon);
      setEposta(s.eposta);
      setAdres(s.adres);
    });
    getLessonHours().then(setLessonHours);
    const onHoursChange = () => getLessonHours().then(setLessonHours);
    window.addEventListener(LESSON_HOURS_EVENT, onHoursChange);
    return () => window.removeEventListener(LESSON_HOURS_EVENT, onHoursChange);
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  async function saveInstitutionInfo() {
    const next = { ...settings, kurumAdi: kurumAdi.trim() || "Dershane", telefon, eposta, adres };
    await saveSettings(next);
    setSettings(next);
    showToast("Kurum bilgileri kaydedildi ✓");
  }

  function updateHourField(id: string, key: "start" | "end", value: string) {
    setLessonHours((prev) => prev.map((h) => (h.id === id ? { ...h, [key]: value } : h)));
  }

  async function handleSaveHours() {
    await saveLessonHours(lessonHours);
    showToast("Ders saatleri kaydedildi ✓");
  }

  async function downloadInvoices() {
    const { downloadPdfReport } = await import("@/lib/pdf-report");
    downloadPdfReport({
      title: "Fatura Geçmişi",
      subtitle: `${settings.kurumAdi || "Dershane"} — Abonelik fatura dökümü`,
      sections: [{ columns: ["Dönem", "Tutar", "Durum"], rows: invoices.map((inv) => [inv.ay, inv.tutar, inv.durum]) }],
      filename: "fatura-gecmisi.pdf",
    });
  }

  function handleTopSave() {
    if (tab === "general") saveInstitutionInfo();
    else if (tab === "schedule") handleSaveHours();
    else showToast("Değişiklikler kaydedildi ✓");
  }

  const inputCls =
    "w-full p-3 border border-border bg-card text-sm rounded-xl focus:outline-none focus:border-teal transition-colors";
  const labelCls = "block text-xs font-semibold text-secondary mb-1";

  if (!acc.ready) return null;
  if (acc.level !== "full") return <AccessDenied />;

  return (
    <>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-primary tracking-tight">Ayarlar</h1>
          <p className="text-sm text-secondary mt-0.5">Kurum, zaman çizelgesi ve sistem tercihlerini yönetin.</p>
        </div>
        <button
          onClick={handleTopSave}
          className="flex items-center gap-1.5 px-4 py-2.5 sm:py-2 bg-primary text-white font-medium hover:bg-opacity-90 text-sm rounded-xl transition-colors"
        >
          <Save className="w-4 h-4" />
          <span>Değişiklikleri Kaydet</span>
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-10">
        {/* Kategori menüsü */}
        <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible border-b lg:border-b-0 border-border pb-2 lg:pb-0 lg:w-56 shrink-0 lg:sticky lg:top-4 lg:h-fit">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setTab(c.id)}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-[14px] text-sm font-medium whitespace-nowrap transition-colors ${
                tab === c.id ? "bg-slate-100 text-primary font-semibold" : "text-secondary hover:bg-slate-100 hover:text-primary"
              }`}
            >
              <c.icon className="w-[18px] h-[18px] shrink-0" />
              <span>{c.label}</span>
              {c.id === "notifications" && <span className="w-2 h-2 rounded-full bg-bordo ml-auto shrink-0" />}
            </button>
          ))}
        </nav>

        {/* İçerik */}
        <div className="flex-1 min-w-0">
          {tab === "general" && (
            <div className="bg-card border border-border p-6 space-y-4 rounded-2xl shadow-soft">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                  <Building2 className="w-[18px] h-[18px] text-teal" />
                  Kurum Bilgileri
                </h2>
                <span className="text-xs text-secondary">Temel kimlik bilgileri</span>
              </div>
              <div>
                <label className={labelCls}>Kurum Adı</label>
                <input type="text" value={kurumAdi} onChange={(e) => setKurumAdi(e.target.value)} className={inputCls} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Telefon</label>
                  <input type="text" value={telefon} onChange={(e) => setTelefon(e.target.value)} placeholder="+90 312 555 44 33" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>E-posta</label>
                  <input type="email" value={eposta} onChange={(e) => setEposta(e.target.value)} placeholder="info@dershane.com.tr" className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Adres</label>
                <input type="text" value={adres} onChange={(e) => setAdres(e.target.value)} placeholder="Çankaya / Ankara, Türkiye" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Logo</label>
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center text-white font-bold text-lg shrink-0 overflow-hidden">
                    {settings.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={settings.logo} alt="Logo" className="w-full h-full object-contain" />
                    ) : (
                      (kurumAdi || "D").charAt(0).toUpperCase()
                    )}
                  </div>
                  <button
                    onClick={() => showToast("Logo yükleme yakında eklenecek.")}
                    className="px-4 py-2 bg-background border border-border text-xs font-medium rounded-full hover:bg-slate-100 transition-colors"
                  >
                    Logo Yükle
                  </button>
                  <span className="text-[11px] text-stone">PNG, JPG, SVG</span>
                </div>
              </div>
            </div>
          )}

          {tab === "schedule" && (
            <div className="bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                  <Clock className="w-[18px] h-[18px] text-teal" />
                  Ders Saatleri
                </h2>
                <span className="text-xs text-secondary">Haftalık ders programı aralıkları</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {lessonHours.map((p) => (
                  <div key={p.id} className="flex items-center gap-2 text-xs border border-border p-3 rounded-xl">
                    <span className="min-w-[56px] font-semibold text-secondary">{p.label}</span>
                    <input
                      type="time"
                      value={p.start}
                      onChange={(e) => updateHourField(p.id, "start", e.target.value)}
                      className="bg-transparent text-xs outline-none"
                    />
                    <span className="text-stone">-</span>
                    <input
                      type="time"
                      value={p.end}
                      onChange={(e) => updateHourField(p.id, "end", e.target.value)}
                      className="bg-transparent text-xs outline-none"
                    />
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-stone">Saatleri düzenleyin, değişiklikler otomatik olarak programlara yansır.</p>
            </div>
          )}

          {tab === "notifications" && (
            <div className="bg-card border border-border p-6 space-y-1 rounded-2xl shadow-soft">
              <div className="flex items-center justify-between border-b border-border pb-3 mb-2">
                <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                  <Bell className="w-[18px] h-[18px] text-teal" />
                  Bildirim Tercihleri
                </h2>
                <span className="text-xs text-secondary">İletişim kanalları</span>
              </div>
              {[
                { label: "SMS Bildirimleri", value: notifSms, set: setNotifSms },
                { label: "E-posta Bildirimleri", value: notifEmail, set: setNotifEmail },
                { label: "Push Bildirimleri", value: notifPush, set: setNotifPush },
                { label: "Haftalık Özet Raporu", value: notifWeekly, set: setNotifWeekly },
              ].map((n) => (
                <div key={n.label} className="flex items-center gap-3 py-2.5">
                  <Toggle active={n.value} onChange={() => n.set((v) => !v)} />
                  <span className="text-sm text-primary font-medium">{n.label}</span>
                </div>
              ))}
            </div>
          )}

          {tab === "security" && (
            <div className="bg-card border border-border p-6 space-y-5 rounded-2xl shadow-soft">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                  <Shield className="w-[18px] h-[18px] text-teal" />
                  Güvenlik & Yedekleme
                </h2>
                <span className="text-xs text-secondary">Veri koruma ve yedekleme</span>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-medium text-secondary mb-1">Güvenlik</div>
                <div className="flex items-center justify-between py-2.5 border-b border-background">
                  <div>
                    <div className="text-sm font-medium text-primary">İki Adımlı Doğrulama (2FA)</div>
                    <div className="text-[11px] text-stone">Ekstra güvenlik katmanı</div>
                  </div>
                  <Toggle active={twoFA} onChange={() => setTwoFA((v) => !v)} />
                </div>
                <div className="flex items-center justify-between py-2.5 border-b border-background">
                  <div>
                    <div className="text-sm font-medium text-primary">Şifre Değiştir</div>
                    <div className="text-[11px] text-stone">Son değiştirilme: 10 Temmuz 2026</div>
                  </div>
                  <button
                    onClick={() => showToast("Şifre değiştirme yakında eklenecek.")}
                    className="px-3.5 py-1.5 bg-background border border-border text-xs font-medium rounded-full hover:bg-slate-100"
                  >
                    Güncelle
                  </button>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="text-sm font-medium text-primary">Son Giriş</div>
                    <div className="text-[11px] text-stone">IP: 192.168.1.1 · Chrome / Windows</div>
                  </div>
                  <span className="text-xs text-secondary">14 Temmuz 2026, 09:30</span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-medium text-secondary mb-1">Yedekleme</div>
                <div className="flex items-center justify-between py-2.5 border-b border-background">
                  <div>
                    <div className="text-sm font-medium text-primary">Son Yedekleme</div>
                    <div className="text-[11px] text-stone">Otomatik yedekleme</div>
                  </div>
                  <span className="text-xs text-secondary">13 Temmuz 2026, 03:00</span>
                </div>
                <div className="flex items-center justify-between py-2.5 border-b border-background">
                  <div>
                    <div className="text-sm font-medium text-primary">Otomatik Yedekleme</div>
                    <div className="text-[11px] text-stone">Sıklık</div>
                  </div>
                  <select
                    value={backupFreq}
                    onChange={(e) => setBackupFreq(e.target.value)}
                    className="px-3 py-1.5 bg-card border border-border text-xs rounded-full focus:outline-none focus:border-teal"
                  >
                    <option value="daily">Günlük</option>
                    <option value="weekly">Haftalık</option>
                    <option value="monthly">Aylık</option>
                  </select>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="text-sm font-medium text-primary">Manuel Yedek Al</div>
                    <div className="text-[11px] text-stone">Anlık yedekleme başlat</div>
                  </div>
                  <button
                    onClick={() => showToast("Yedekleme başlatıldı ✓")}
                    className="px-3.5 py-1.5 bg-primary text-white text-xs font-medium rounded-full hover:bg-opacity-90"
                  >
                    Yedek Al
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === "billing" && (
            <div className="space-y-6">
              <div className="bg-card border border-border p-6 rounded-2xl shadow-soft space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                    <CreditCard className="w-[18px] h-[18px] text-teal" />
                    Abonelik & Fatura
                  </h2>
                  <span className="text-xs text-secondary">Plan ve ödeme geçmişi</span>
                </div>
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-semibold text-primary">Pro Plan</span>
                      <span className="bg-sage text-olive text-[10px] px-2 py-0.5 font-bold rounded-full">Aylık</span>
                    </div>
                    <div className="text-sm text-secondary mt-0.5">
                      <span className="font-bold text-primary">₺ 699</span> / ay
                    </div>
                    <div className="text-[11px] text-stone mt-0.5">Son yenileme: 1 Temmuz 2026 · Sonraki: 1 Ağustos 2026</div>
                  </div>
                  <button
                    onClick={() => setContactOpen(true)}
                    className="px-4 py-2 bg-primary text-white text-xs font-semibold rounded-full hover:bg-opacity-90 transition-colors"
                  >
                    Planı Yükselt
                  </button>
                </div>
                <div className="border-t border-border pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-primary">Fatura Geçmişi</span>
                    <button onClick={downloadInvoices} className="text-xs text-secondary hover:text-primary underline flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" />
                      Tümünü İndir
                    </button>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-secondary uppercase text-[10px]">
                        <th className="py-1 font-semibold">Dönem</th>
                        <th className="py-1 font-semibold">Tutar</th>
                        <th className="py-1 font-semibold">Durum</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-background">
                      {invoices.map((inv) => (
                        <tr key={inv.ay}>
                          <td className="py-2 text-primary">{inv.ay}</td>
                          <td className="py-2 text-secondary">{inv.tutar}</td>
                          <td className="py-2">
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sage text-olive uppercase">{inv.durum}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
                <h2 className="text-sm font-semibold text-primary border-b border-border pb-3">Kullanım İstatistikleri</h2>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-secondary">Kullanılan Kontenjan</span>
                    <span className="font-bold text-primary">42 / 100</span>
                  </div>
                  <div className="w-full bg-background h-1.5 rounded-full overflow-hidden">
                    <div className="bg-olive h-full transition-[width] duration-300 ease-out rounded-full" style={{ width: "42%" }}></div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { label: "Deneme", value: "124" },
                    { label: "Ödev", value: "342" },
                    { label: "Öğrenci", value: "42" },
                    { label: "Rehberlik", value: "21" },
                  ].map((s) => (
                    <div key={s.label} className="bg-background p-2.5 border border-border text-center rounded-xl">
                      <span className="block text-secondary">{s.label}</span>
                      <span className="font-bold text-primary">{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal open={contactOpen} onClose={() => setContactOpen(false)} title="İletişime Geç" icon={Phone} maxWidth="max-w-md">
        <div className="text-xs space-y-3">
          <p className="text-secondary">Plan yükseltme veya özel teklifler için bizimle iletişime geçin.</p>
          <div className="bg-background border border-border p-3 space-y-2 rounded-xl">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-teal" />
              <span className="text-primary">{contactInfo.phone}</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-teal" />
              <span className="text-primary">{contactInfo.email}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-teal" />
              <span className="text-primary">{contactInfo.address}</span>
            </div>
          </div>
          <p className="text-[11px] text-stone">Bu bilgiler admin panelinden güncellenebilir.</p>
        </div>
        <div className="pt-2 flex justify-end border-t border-border">
          <button onClick={() => setContactOpen(false)} className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 text-xs font-medium rounded-full">Kapat</button>
        </div>
      </Modal>

      <Toast message={toast} />
    </>
  );
}
