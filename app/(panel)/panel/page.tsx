"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Download, Trophy } from "lucide-react";
import AccessDenied from "@/components/ui/AccessDenied";
import DersBaslangicPaneli from "@/components/panel/DersBaslangicPaneli";
import { usePageAccess } from "@/lib/use-access";

const urgentTopics = [
  { ders: "Matematik", konu: "Trigonometri 2", kademe: "12. Sınıf", frekans: "42 Öğrenci (%68)", basari: "%34.2" },
  { ders: "Fizik", konu: "Elektrik ve Magnetizma", kademe: "11. Sınıf", frekans: "29 Öğrenci (%51)", basari: "%41.0" },
  { ders: "Matematik", konu: "Fonksiyonlar", kademe: "10. Sınıf", frekans: "38 Öğrenci (%58)", basari: "%39.5" },
];

const topStudents = [
  { grup: "12 TYT", ad: "Mehmet Demir", studentId: 3, net: "74.0 Net", sinav: "TYT Deneme 5", examId: 1 },
  { grup: "12 AYT", ad: "Ayşe Kara", studentId: 4, net: "51.5 Net", sinav: "AYT Deneme 4", examId: 2 },
  { grup: "11 TYT", ad: "Ahmet Yılmaz", studentId: 1, net: "68.5 Net", sinav: "TYT Deneme 3", examId: 1 },
  { grup: "11 AYT", ad: "Zeynep Kaya", studentId: 4, net: "42.0 Net", sinav: "AYT Deneme 2", examId: 2 },
  { grup: "10. Sınıf", ad: "Elif Yıldız", studentId: 6, net: "82.5 Net", sinav: "10. Sınıf Deneme 2", examId: 3 },
  { grup: "9. Sınıf", ad: "Ali Can", studentId: 5, net: "76.0 Net", sinav: "9. Sınıf Deneme 1", examId: 4 },
];

export default function DashboardPage() {
  // NOT: Bu sayfanın verileri şu an temsili (hardcoded demo) olduğu için
  // "own" seviyesinde veri filtrelemesi anlamlı değil — sadece sayfa erişimi
  // denetleniyor. Gerçek veriye geçildiğinde kapsam filtresi eklenmeli.
  const acc = usePageAccess("panel");
  const [grade, setGrade] = useState("12");
  const [avgMode, setAvgMode] = useState<"deneme" | "yazili">("deneme");

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  async function downloadReport() {
    const { downloadPdfReport } = await import("@/lib/pdf-report");
    downloadPdfReport({
      title: "Genel Bakış Raporu",
      subtitle: "Okul genel akademik durum ve acil müdahale gerektiren metrikler",
      meta: [
        { label: "Toplam Öğrenci", value: "340" },
        { label: "Toplam Sınıf/Şube", value: "12" },
        { label: "Sınav Ortalaması", value: "58.4 Net" },
        { label: "Aktif Takip Edilen", value: "112" },
      ],
      sections: [
        {
          heading: "Acil Müdahale Listesi",
          columns: ["Ders", "Konu", "Kademe", "Hata Frekansı", "Başarı"],
          rows: urgentTopics.map((t) => [t.ders, t.konu, t.kademe, t.frekans, t.basari]),
        },
        {
          heading: "Güncel Denemede Birinciler",
          columns: ["Grup", "Öğrenci", "Net", "Sınav"],
          rows: topStudents.map((t) => [t.grup, t.ad, t.net, t.sinav]),
        },
      ],
      filename: "genel-bakis-raporu.pdf",
    });
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Genel Bakış</h1>
          <p className="text-xs text-slate-500">Okul genel akademik durum ve acil müdahale gerektiren metrikler.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          <div className="flex items-center gap-1 border border-slate-300 bg-white p-1 text-xs font-mono">
            {["9", "10", "11", "12"].map((g) => (
              <button
                key={g}
                onClick={() => setGrade(g)}
                className={
                  grade === g
                    ? "px-3 py-2 sm:py-1 bg-slate-900 text-white font-bold"
                    : "px-3 py-2 sm:py-1 hover:bg-slate-100 text-slate-600"
                }
              >
                {g}
              </button>
            ))}
          </div>
          <button
            onClick={downloadReport}
            className="flex items-center gap-1.5 px-3 py-2 sm:py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF Dışa Aktar</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-white border border-slate-200 p-4 space-y-1">
          <span className="text-slate-500 font-medium block">Toplam Öğrenci</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900">340</span>
            <span className="text-emerald-600 font-mono text-[11px] font-semibold">▲ +%8.5 (30 gün)</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 p-4 space-y-1">
          <span className="text-slate-500 font-medium block">Toplam Sınıf / Şube</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900">12</span>
            <span className="text-slate-500 font-mono text-[11px]">Şube (9–12)</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 p-4 space-y-1 border-l-4 border-l-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium block">Sınav Ortalaması</span>
            <div className="flex bg-slate-100 p-0.5 border border-slate-200 text-[10px] font-mono">
              <button
                onClick={() => setAvgMode("deneme")}
                className={avgMode === "deneme" ? "px-1.5 py-0.5 bg-slate-900 text-white font-bold" : "px-1.5 py-0.5 text-slate-600 hover:text-slate-900"}
              >
                Deneme
              </button>
              <button
                onClick={() => setAvgMode("yazili")}
                className={avgMode === "yazili" ? "px-1.5 py-0.5 bg-slate-900 text-white font-bold" : "px-1.5 py-0.5 text-slate-600 hover:text-slate-900"}
              >
                Yazılı
              </button>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900">{avgMode === "deneme" ? "58.4 Net" : "72.6 Puan"}</span>
            <span className="text-emerald-600 font-mono text-[11px] font-semibold">▲ {avgMode === "deneme" ? "+3.2 Net" : "+1.8 Puan"}</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 p-4 space-y-1">
          <span className="text-slate-500 font-medium block">Aktif Takip Edilen</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900">112</span>
            <span className="text-slate-400 font-mono text-[11px]">Kapasite: %100</span>
          </div>
        </div>
      </div>

      <DersBaslangicPaneli />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Acil Müdahale Listesi</h2>
            </div>
            <span className="text-[11px] font-mono text-slate-500">Başarı Eşiği: &lt;%50</span>
          </div>

          {/* Mobil/tablet: kart görünümü */}
          <div className="lg:hidden space-y-2">
            {urgentTopics.map((t, i) => (
              <div key={i} className="bg-white border border-slate-200 p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 text-sm">{t.ders}</span>
                  <span className="bg-slate-100 border border-slate-200 px-1 py-0.5 text-[11px] font-mono">{t.kademe}</span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono">{t.konu}</div>
                <div className="flex items-center justify-between text-[11px] pt-1">
                  <span className="text-slate-700 font-mono">{t.frekans}</span>
                  <span className="font-mono font-bold text-red-600">{t.basari}</span>
                </div>
                <Link href="/etutler" className="block text-center mt-2 px-2.5 py-2 bg-slate-900 text-white font-medium hover:bg-slate-800 text-[11px]">
                  Etüt Tanımla
                </Link>
              </div>
            ))}
          </div>

          {/* Masaüstü: tablo */}
          <table className="hidden lg:table w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 font-mono text-slate-500 uppercase">
                <th className="p-2">DERS / KONU</th>
                <th className="p-2">SIRA / KADEMESİ</th>
                <th className="p-2">HATA FREKANSI</th>
                <th className="p-2">BAŞARI</th>
                <th className="p-2 text-right">AKSİYON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {urgentTopics.map((t, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="p-2">
                    <div className="font-semibold text-slate-900">{t.ders}</div>
                    <div className="text-[11px] text-slate-500 font-mono">{t.konu}</div>
                  </td>
                  <td className="p-2 font-mono">
                    <span className="bg-slate-100 border border-slate-200 px-1 py-0.5">{t.kademe}</span>
                  </td>
                  <td className="p-2 font-mono text-slate-700">{t.frekans}</td>
                  <td className="p-2 font-mono font-bold text-red-600">{t.basari}</td>
                  <td className="p-2 text-right">
                    <Link href="/etutler" className="inline-block px-2.5 py-1 bg-slate-900 text-white font-medium hover:bg-slate-800 text-[11px]">
                      Etüt Tanımla
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 p-4 space-y-3">
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              Güncel Denemede Birinciler
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {topStudents.map((t, i) => (
              <div key={i} className="bg-slate-50 border border-slate-200 p-2.5 space-y-1">
                <div className="text-[10px] font-bold text-slate-700 uppercase">{t.grup}</div>
                <Link href={`/ogrenci/${t.studentId}`} className="font-medium text-slate-900 hover:underline block truncate">
                  {t.ad}
                </Link>
                <span className="font-mono text-slate-600 block">{t.net}</span>
                <Link href={`/sinavlar/${t.examId}`} className="text-[10px] text-slate-500 hover:underline block truncate">
                  {t.sinav}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
