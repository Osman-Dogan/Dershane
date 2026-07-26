"use client";

import { useEffect, useState } from "react";
import { Clock, Database, Download, Mail, MapPin, Phone, RefreshCw, Save } from "lucide-react";
import { DEFAULT_SETTINGS, getSettings, saveSettings, type Settings } from "@/lib/settings";
import { getLessonHours, LESSON_HOURS_EVENT, saveLessonHours, type LessonHour } from "@/lib/lesson-hours";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import { usePageAccess } from "@/lib/use-access";
import { downloadPdfReport } from "@/lib/pdf-report";
import {
  getSonYedekSnapshot,
  getYedeklemeLog,
  YEDEKLEME_EVENT,
  yedekAl,
  yedegiIndir,
  type YedeklemeLogKaydi,
} from "@/lib/yedekleme";

const invoices = [
  { ay: "Haziran 2026", tutar: "₺ 699", durum: "Ödendi" },
  { ay: "Mayıs 2026", tutar: "₺ 699", durum: "Ödendi" },
  { ay: "Nisan 2026", tutar: "₺ 699", durum: "Ödendi" },
  { ay: "Mart 2026", tutar: "₺ 699", durum: "Ödendi" },
  { ay: "Şubat 2026", tutar: "₺ 699", durum: "Bekliyor" },
];

const contactInfo = {
  phone: "+90 312 555 44 33",
  email: "info@dershane.com.tr",
  address: "Çankaya / Ankara, Türkiye",
};

export default function AyarlarPage() {
  const acc = usePageAccess("ayarlar");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [kurumAdi, setKurumAdi] = useState("");
  const [saved, setSaved] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  const [lessonHours, setLessonHours] = useState<LessonHour[]>([]);
  const [hoursSaved, setHoursSaved] = useState(false);

  const [yedekLog, setYedekLog] = useState<YedeklemeLogKaydi[]>([]);
  const [sonYedekTarihi, setSonYedekTarihi] = useState<string | null>(null);
  const [yedekToast, setYedekToast] = useState(false);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      setKurumAdi(s.kurumAdi);
    });
    getLessonHours().then(setLessonHours);
    const onHoursChange = () => getLessonHours().then(setLessonHours);
    window.addEventListener(LESSON_HOURS_EVENT, onHoursChange);
    return () => {
      window.removeEventListener(LESSON_HOURS_EVENT, onHoursChange);
    };
  }, []);

  useEffect(() => {
    function loadYedek() {
      setYedekLog(getYedeklemeLog());
      setSonYedekTarihi(getSonYedekSnapshot()?.alinmaTarihi ?? null);
    }
    loadYedek();
    window.addEventListener(YEDEKLEME_EVENT, loadYedek);
    return () => window.removeEventListener(YEDEKLEME_EVENT, loadYedek);
  }, []);

  function simdiYedekle() {
    yedekAl();
    setYedekToast(true);
    setTimeout(() => setYedekToast(false), 2500);
  }

  function yedegiIndirClick() {
    if (!yedegiIndir()) {
      alert("Henüz alınmış bir yedek yok. Önce \"Şimdi Yedekle\"ye tıklayın.");
    }
  }

  async function saveSchoolName() {
    const next = { ...settings, kurumAdi: kurumAdi.trim() || "Dershane" };
    await saveSettings(next);
    setSettings(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  function updateHourField(id: string, key: "start" | "end", value: string) {
    setLessonHours((prev) => prev.map((h) => (h.id === id ? { ...h, [key]: value } : h)));
  }

  async function handleSaveHours() {
    await saveLessonHours(lessonHours);
    setHoursSaved(true);
    setTimeout(() => setHoursSaved(false), 2500);
  }

  function downloadInvoices() {
    downloadPdfReport({
      title: "Fatura Geçmişi",
      subtitle: `${settings.kurumAdi || "Dershane"} — Abonelik fatura dökümü`,
      sections: [{ columns: ["Dönem", "Tutar", "Durum"], rows: invoices.map((inv) => [inv.ay, inv.tutar, inv.durum]) }],
      filename: "fatura-gecmisi.pdf",
    });
  }

  const inputCls =
    "w-full p-2 border border-slate-200 bg-white text-xs focus:outline-none focus:border-slate-900 transition-colors";
  const labelCls = "block text-[11px] font-semibold text-slate-600 mb-1 uppercase tracking-wide";

  if (!acc.ready) return null;
  if (acc.level !== "full") return <AccessDenied />;

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Ayarlar</h1>
          <p className="text-xs text-slate-500 mt-0.5">Kurum bilgilerini, ders saatlerini ve abonelik ayarlarını yönetin.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 p-4 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">Kurum Bilgileri</h2>
            <div>
              <label className={labelCls}>Kurum Adı</label>
              <div className="flex gap-2">
                <input type="text" value={kurumAdi} onChange={(e) => setKurumAdi(e.target.value)} className={`${inputCls} flex-1`} />
                <button
                  onClick={saveSchoolName}
                  className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Kaydet</span>
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Bu isim sol üstte ve başlıklarda görünür.</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Ders Saatleri</h2>
              </div>
              <button onClick={handleSaveHours} className="flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900">
                <Save className="w-3.5 h-3.5" />
                <span>Kaydet</span>
              </button>
            </div>
            <p className="text-[10px] text-slate-400 -mt-1">Haftalık ders programında kullanılacak saat aralıklarını ayarlayın.</p>
            <div className="space-y-1.5">
              {lessonHours.map((p) => (
                <div key={p.id} className="flex items-center gap-2 text-xs border-b border-slate-100 last:border-0 py-1">
                  <span className="min-w-[70px] font-semibold text-slate-900">{p.label}</span>
                  <input
                    type="time"
                    value={p.start}
                    onChange={(e) => updateHourField(p.id, "start", e.target.value)}
                    className="border border-slate-200 px-2 py-1 text-xs bg-white focus:outline-none focus:border-slate-900"
                  />
                  <span className="text-slate-400">-</span>
                  <input
                    type="time"
                    value={p.end}
                    onChange={(e) => updateHourField(p.id, "end", e.target.value)}
                    className="border border-slate-200 px-2 py-1 text-xs bg-white focus:outline-none focus:border-slate-900"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Veri Yedekleme</h2>
              </div>
              <button onClick={simdiYedekle} className="flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Şimdi Yedekle</span>
              </button>
            </div>
            <p className="text-[10px] text-slate-400 -mt-1">
              Tüm veriler günde bir kez otomatik olarak yedeklenir. Cihazınıza indirdiğiniz yedek, tarayıcı hafızasından bağımsız gerçek bir dosyadır.
            </p>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Son yedek</span>
              <span className="font-mono font-semibold text-slate-900">
                {sonYedekTarihi ? new Date(sonYedekTarihi).toLocaleString("tr-TR") : "Henüz alınmadı"}
              </span>
            </div>
            <button onClick={yedegiIndirClick} className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1">
              <Download className="w-3.5 h-3.5" />
              <span>Son Yedeği İndir (.json)</span>
            </button>
            <div>
              <p className="text-[10px] font-mono text-slate-500 uppercase mb-1.5">Yedekleme Günlüğü</p>
              <div className="space-y-1 max-h-32 overflow-y-auto scroll-area">
                {yedekLog.length === 0 && <p className="text-xs text-slate-400 italic">Henüz yedekleme kaydı yok.</p>}
                {yedekLog.slice(0, 10).map((l) => (
                  <div key={l.id} className="flex items-center justify-between text-[11px] border-b border-slate-50 last:border-0 py-1">
                    <span className="font-mono text-slate-500">{new Date(l.tarih).toLocaleString("tr-TR")}</span>
                    <span
                      className={
                        l.durum === "basarili"
                          ? "text-[10px] font-semibold px-1.5 py-0.5 border uppercase bg-green-50 text-green-600 border-green-200"
                          : "text-[10px] font-semibold px-1.5 py-0.5 border uppercase bg-red-50 text-red-600 border-red-200"
                      }
                      title={l.hata}
                    >
                      {l.durum === "basarili" ? "Başarılı" : "Başarısız"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-slate-200 p-4 space-y-3 border-l-4 border-l-slate-900">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-900">Mevcut Plan</span>
                <span className="ml-2 bg-amber-50 text-amber-700 border border-amber-200 text-[10px] px-1.5 py-0.5 font-mono font-bold">Pro</span>
              </div>
              <span className="text-xs font-mono text-slate-500">Aylık</span>
            </div>
            <div>
              <span className="text-2xl font-bold font-mono text-slate-900">₺ 699</span>
              <span className="text-xs text-slate-500"> / ay</span>
            </div>
            <div className="text-xs text-slate-600 space-y-0.5">
              <p>✓ 100 öğrenci kontenjanı</p>
              <p>✓ Tüm modüller (Deneme, Ödev, Sınıf)</p>
              <p>✓ Rehberlik raporları</p>
              <p>✓ 7/24 destek</p>
            </div>
            <button
              onClick={() => setContactOpen(true)}
              className="w-full py-2 bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 mt-2 flex items-center justify-center gap-1.5"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>İletişime Geç</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">Kullanım İstatistikleri</h2>
            <div>
              <div className="flex justify-between text-xs mb-0.5">
                <span className="text-slate-500">Kullanılan Kontenjan</span>
                <span className="font-mono font-bold text-slate-900">42 / 100</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 border border-slate-200">
                <div className="bg-slate-900 h-full" style={{ width: "42%" }}></div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { label: "Deneme", value: "124" },
                { label: "Ödev", value: "342" },
                { label: "Öğrenci", value: "42" },
                { label: "Rehberlik", value: "21" },
              ].map((s) => (
                <div key={s.label} className="bg-slate-50 p-2 border border-slate-200 text-center">
                  <span className="block text-slate-500">{s.label}</span>
                  <span className="font-bold font-mono text-slate-900">{s.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">Fatura Geçmişi</h2>
            <div className="space-y-0.5">
              {invoices.map((inv) => (
                <div key={inv.ay} className="flex justify-between items-center py-2 border-b border-slate-100 last:border-b-0 text-xs">
                  <span>{inv.ay}</span>
                  <span className="font-mono">{inv.tutar}</span>
                  <span
                    className={
                      inv.durum === "Ödendi"
                        ? "text-[10px] font-semibold px-2 py-0.5 border uppercase bg-green-50 text-green-600 border-green-200"
                        : "text-[10px] font-semibold px-2 py-0.5 border uppercase bg-amber-50 text-amber-600 border-amber-200"
                    }
                  >
                    {inv.durum}
                  </span>
                </div>
              ))}
            </div>
            <button onClick={downloadInvoices} className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1">
              <Download className="w-3.5 h-3.5" />
              <span>Tüm Faturaları İndir</span>
            </button>
          </div>
        </div>
      </div>

      <Modal open={contactOpen} onClose={() => setContactOpen(false)} title="İletişime Geç" icon={Phone} maxWidth="max-w-md">
        <div className="text-xs space-y-3">
          <p className="text-slate-500">Plan yükseltme veya özel teklifler için bizimle iletişime geçin.</p>
          <div className="bg-slate-50 border border-slate-200 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-slate-600" />
              <span className="text-slate-700">{contactInfo.phone}</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-slate-600" />
              <span className="text-slate-700">{contactInfo.email}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-600" />
              <span className="text-slate-700">{contactInfo.address}</span>
            </div>
          </div>
          <p className="text-[10px] text-slate-400">Bu bilgiler admin panelinden güncellenebilir.</p>
        </div>
        <div className="pt-2 flex justify-end border-t border-slate-100">
          <button onClick={() => setContactOpen(false)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium">Kapat</button>
        </div>
      </Modal>

      {(saved || hoursSaved || yedekToast) && (
        <div className="fixed bottom-4 right-4 bg-slate-900 text-white text-xs px-4 py-2 border border-slate-700 z-50">
          {saved ? "Kurum adı kaydedildi ✓" : yedekToast ? "Yedekleme tamamlandı ✓" : "Ders saatleri kaydedildi ✓"}
        </div>
      )}
    </>
  );
}
