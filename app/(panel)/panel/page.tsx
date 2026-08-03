"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, BarChart2, Calendar, Clock, Download, FileText, Trophy } from "lucide-react";
import AccessDenied from "@/components/ui/AccessDenied";
import { LineChart } from "@/components/ui/Charts";
import DersBaslangicPaneli from "@/components/panel/DersBaslangicPaneli";
import EtutBaslangicPaneli from "@/components/panel/EtutBaslangicPaneli";
import OdevBildirimPaneli from "@/components/panel/OdevBildirimPaneli";
import { getSession } from "@/lib/session";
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

const bugunkuProgram = [
  { time: "09:00", title: "Matematik Etütü", desc: "Trigonometri · 12-A", meta: "Mustafa Hoca", dot: "bg-olive" },
  { time: "11:30", title: "TYT Deneme", desc: "345 TYT Deneme 4 · 12-B", meta: "32 öğrenci", dot: "bg-amber" },
  { time: "13:00", title: "Fizik Etütü", desc: "Elektrik Devreleri · 11-A", meta: "Ayşe Hoca", dot: "bg-teal" },
  { time: "16:00", title: "Veli Görüşmesi", desc: "Ahmet Yılmaz · Rehberlik", meta: "30 dk", dot: "bg-bordo" },
];

const sonDenemeler = [
  { ad: "345 TYT Deneme 3", sube: "12-A", tarih: "12.07.2026", katilim: "32 / 34", ort: "58,4" },
  { ad: "Miray AYT Deneme 2", sube: "12-B", tarih: "05.07.2026", katilim: "28 / 30", ort: "42,0" },
  { ad: "3D TYT Deneme 1", sube: "11-A", tarih: "28.06.2026", katilim: "30 / 32", ort: "62,1" },
];

const yaklasanEtkinlikler = [
  { tarih: "16 Tem", title: "TYT Deneme", desc: "345 TYT Deneme 5 · 12-A", status: "upcoming" as const },
  { tarih: "16 Tem", title: "Matematik Etütü", desc: "Mustafa Hoca · 12-B", status: "upcoming" as const },
  { tarih: "17 Tem", title: "Veli Görüşmesi", desc: "Zeynep Kara · Rehberlik", status: "today" as const },
  { tarih: "18 Tem", title: "Fizik Etütü", desc: "Ayşe Hoca · 11-A", status: "upcoming" as const },
];

const chartDataSets: Record<string, { labels: string[]; values: number[]; avg: string; last: string }> = {
  all: { labels: ["Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül"], values: [48.2, 52.5, 58.4, 62.1, 68.0, 74.5], avg: "62,4", last: "74,5" },
  "9": { labels: ["Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül"], values: [40.0, 44.5, 50.2, 55.8, 60.1, 64.0], avg: "52,4", last: "64,0" },
  "10": { labels: ["Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül"], values: [45.5, 50.0, 55.0, 58.5, 62.0, 67.5], avg: "56,4", last: "67,5" },
  "11": { labels: ["Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül"], values: [50.0, 54.5, 60.0, 64.0, 68.5, 72.0], avg: "61,5", last: "72,0" },
  "12": { labels: ["Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül"], values: [48.2, 52.5, 58.4, 62.1, 68.0, 74.5], avg: "62,4", last: "74,5" },
};

export default function DashboardPage() {
  // NOT: Bu sayfanın verileri şu an temsili (hardcoded demo) olduğu için
  // "own" seviyesinde veri filtrelemesi anlamlı değil — sadece sayfa erişimi
  // denetleniyor. Gerçek veriye geçildiğinde kapsam filtresi eklenmeli.
  const acc = usePageAccess("panel");
  const session = getSession();
  const [chartFilter, setChartFilter] = useState<"all" | "9" | "10" | "11" | "12">("all");

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  const chartData = chartDataSets[chartFilter];
  const firstName = session?.name?.split(" ")[0] ?? "";

  async function downloadReport() {
    const { downloadPdfReport } = await import("@/lib/pdf-report");
    downloadPdfReport({
      title: "Genel Bakış Raporu",
      subtitle: "Okul genel akademik durum ve acil müdahale gerektiren metrikler",
      meta: [
        { label: "Toplam Öğrenci", value: "340" },
        { label: "Bugünkü Etüt", value: "12 / 14" },
        { label: "Yaklaşan Deneme", value: "2 (bu hafta)" },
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-primary tracking-tight">Merhaba {firstName || "👋"} 👋</h1>
        <button
          onClick={downloadReport}
          className="flex items-center gap-1.5 px-4 py-2.5 sm:py-2 border border-border bg-card hover:bg-slate-50 text-xs font-medium text-primary rounded-full transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>PDF Dışa Aktar</span>
        </button>
      </div>

      {/* KPI KARTLARI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr] gap-4 text-xs">
        <div className="sm:col-span-2 lg:col-span-1 bg-card border border-border p-6 space-y-1 rounded-2xl shadow-soft hover:shadow-medium hover:-translate-y-0.5 transition-all">
          <span className="text-secondary font-medium block">Toplam Öğrenci</span>
          <div className="flex items-baseline gap-2">
            <span className="text-[2.2rem] font-bold text-primary leading-none">340</span>
            <span className="text-olive font-semibold text-[11px]">▲ %8,5</span>
          </div>
          <div className="text-stone text-[10px] mt-1">Geçen aya göre +26 öğrenci</div>
        </div>
        <div className="bg-card border border-border p-6 space-y-1 rounded-2xl shadow-soft hover:shadow-medium hover:-translate-y-0.5 transition-all">
          <span className="text-secondary font-medium block">Bugünkü Etüt</span>
          <div className="flex items-baseline gap-2">
            <span className="text-[2.2rem] font-bold text-primary leading-none">12</span>
            <span className="text-secondary text-xs">/ 14</span>
          </div>
          <div className="text-stone text-[10px] mt-1">2 öğrenci katılmadı</div>
        </div>
        <div className="bg-card border border-border p-6 space-y-1 rounded-2xl shadow-soft hover:shadow-medium hover:-translate-y-0.5 transition-all">
          <span className="text-secondary font-medium block">Yaklaşan Deneme</span>
          <div className="flex items-baseline gap-2">
            <span className="text-[2.2rem] font-bold text-primary leading-none">2</span>
            <span className="text-secondary text-xs">bu hafta</span>
          </div>
          <div className="text-stone text-[10px] mt-1">TYT · 16 Temmuz</div>
        </div>
      </div>

      <DersBaslangicPaneli />
      <EtutBaslangicPaneli />
      <OdevBildirimPaneli />

      {/* ORTA ALAN: Acil Müdahale | Bugünkü Program */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-[18px] h-[18px] text-bordo" />
              <h2 className="text-sm font-semibold text-primary">Acil Müdahale</h2>
            </div>
            <Link href="/ogrenci" className="text-xs text-secondary hover:text-primary underline">Tümünü Gör</Link>
          </div>

          {/* Mobil/tablet: kart görünümü */}
          <div className="lg:hidden space-y-2">
            {urgentTopics.map((t, i) => (
              <div key={i} className="bg-card border border-border p-3 space-y-1 rounded-xl">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-primary text-sm">{t.ders}</span>
                  <span className="bg-background border border-border px-2 py-0.5 text-[11px] rounded-full">{t.kademe}</span>
                </div>
                <div className="text-[11px] text-secondary">{t.konu}</div>
                <div className="flex items-center justify-between text-[11px] pt-1">
                  <span className="text-secondary">{t.frekans}</span>
                  <span className="font-bold text-bordo bg-red-50 border border-red-100 px-1.5 py-0.5 rounded-full">{t.basari}</span>
                </div>
                <Link href="/etutler" className="block text-center mt-2 px-2.5 py-2 bg-primary text-white font-medium hover:bg-opacity-90 text-[11px] rounded-full">
                  Etüt Tanımla
                </Link>
              </div>
            ))}
          </div>

          {/* Masaüstü: tablo */}
          <table className="hidden lg:table w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-secondary uppercase text-[11px] tracking-wide">
                <th className="p-2 font-semibold">Öğrenci / Sebep</th>
                <th className="p-2 font-semibold">Öncelik</th>
                <th className="p-2 font-semibold">Durum</th>
                <th className="p-2 text-right font-semibold">Son İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background">
              {urgentTopics.map((t, i) => (
                <tr key={i} className="hover:bg-background transition-colors">
                  <td className="p-2.5">
                    <div className="font-semibold text-primary">{t.ders}</div>
                    <div className="text-[11px] text-secondary">{t.konu} · {t.kademe}</div>
                  </td>
                  <td className="p-2.5">
                    <span className="bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">Yüksek</span>
                  </td>
                  <td className="p-2.5">
                    <span className="font-bold text-bordo bg-red-50 border border-red-100 px-1.5 py-0.5 rounded-full">{t.basari}</span>
                  </td>
                  <td className="p-2.5 text-right">
                    <Link href="/etutler" className="inline-block px-3 py-1.5 bg-primary text-white font-medium hover:bg-opacity-90 text-[11px] rounded-full transition-colors">
                      Etüt Tanımla
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Bugünkü Program (Timeline) */}
        <div className="lg:col-span-4 bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <Calendar className="w-[18px] h-[18px] text-teal" />
              Bugünkü Program
            </h2>
          </div>
          <div className="relative pl-5">
            <div className="absolute left-[3px] top-1 bottom-1 w-0.5 bg-background rounded" />
            {bugunkuProgram.map((e, i) => (
              <div key={i} className="relative py-2 border-b border-background last:border-0">
                <span className={`absolute -left-5 top-3 w-2 h-2 rounded-full border-2 border-card ${e.dot}`} />
                <div className="text-xs font-semibold text-primary">{e.time}</div>
                <div className="text-sm font-medium text-primary">{e.title}</div>
                <div className="text-[11px] text-secondary">{e.desc}</div>
                <div className="text-[10px] text-stone mt-0.5">{e.meta}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ALT ALAN: Deneme Grafiği | Son Denemeler + Yaklaşan Etkinlikler */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Grafik */}
        <div className="bg-card border border-border p-6 rounded-2xl shadow-soft space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border pb-3">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <BarChart2 className="w-[18px] h-[18px] text-teal" />
              Son 6 Deneme Ortalaması
            </h2>
            <div className="flex gap-1 flex-wrap">
              {(["all", "9", "10", "11", "12"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setChartFilter(f)}
                  className={
                    chartFilter === f
                      ? "px-3 py-1 text-[11px] font-semibold bg-primary text-white rounded-full"
                      : "px-3 py-1 text-[11px] font-medium text-secondary border border-border hover:bg-background rounded-full"
                  }
                >
                  {f === "all" ? "Tümü" : f}
                </button>
              ))}
            </div>
          </div>
          <div className="h-40">
            <LineChart labels={chartData.labels} values={chartData.values} color="#4A5B4E" />
          </div>
          <div className="flex gap-8 pt-3 border-t border-border">
            <div>
              <div className="text-xs text-secondary font-medium">Genel Ortalama</div>
              <div className="text-lg font-bold text-primary">{chartData.avg}</div>
            </div>
            <div>
              <div className="text-xs text-secondary font-medium">Son Deneme</div>
              <div className="text-lg font-bold text-primary">{chartData.last}</div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Son Denemeler */}
          <div className="bg-card border border-border p-6 rounded-2xl shadow-soft space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                <FileText className="w-[18px] h-[18px] text-teal" />
                Son Denemeler
              </h2>
              <Link href="/sinavlar" className="text-xs text-secondary hover:text-primary underline">Tümünü Gör</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-secondary uppercase text-[10px]">
                    <th className="py-1 font-semibold">Deneme</th>
                    <th className="py-1 font-semibold">Tarih</th>
                    <th className="py-1 font-semibold">Katılım</th>
                    <th className="py-1 text-right font-semibold">Ort.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-background">
                  {sonDenemeler.map((d, i) => (
                    <tr key={i}>
                      <td className="py-2">
                        <div className="font-medium text-primary">{d.ad}</div>
                        <div className="text-[10px] text-stone">{d.sube}</div>
                      </td>
                      <td className="py-2 text-secondary">{d.tarih}</td>
                      <td className="py-2 text-secondary">{d.katilim}</td>
                      <td className="py-2 text-right font-semibold text-primary">{d.ort}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Yaklaşan Etkinlikler */}
          <div className="bg-card border border-border p-6 rounded-2xl shadow-soft space-y-1">
            <div className="flex items-center justify-between border-b border-border pb-3 mb-1">
              <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                <Clock className="w-[18px] h-[18px] text-teal" />
                Yaklaşan Etkinlikler
              </h2>
              <span className="text-xs text-secondary">Önümüzdeki 3 gün</span>
            </div>
            {yaklasanEtkinlikler.map((e, i) => (
              <div key={i} className="flex items-center gap-3 py-2 border-b border-background last:border-0">
                <span className="text-xs font-semibold text-primary min-w-[50px]">{e.tarih}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-primary truncate">{e.title}</div>
                  <div className="text-[11px] text-secondary truncate">{e.desc}</div>
                </div>
                <span
                  className={
                    e.status === "today"
                      ? "text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap"
                      : "text-[10px] font-medium px-2 py-0.5 rounded-full bg-sage text-olive whitespace-nowrap"
                  }
                >
                  {e.status === "today" ? "Bugün" : "Yakında"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Güncel Denemede Birinciler */}
      <div className="bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
            <Trophy className="w-[18px] h-[18px] text-amber" />
            Güncel Denemede Birinciler
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          {topStudents.map((t, i) => (
            <div key={i} className="bg-background border border-border p-3 space-y-1 rounded-xl">
              <div className="text-[10px] font-bold text-secondary uppercase">{t.grup}</div>
              <Link href={`/ogrenci/${t.studentId}`} className="font-medium text-primary hover:underline block truncate">
                {t.ad}
              </Link>
              <span className="text-secondary block">{t.net}</span>
              <Link href={`/sinavlar/${t.examId}`} className="text-[10px] text-secondary hover:underline block truncate">
                {t.sinav}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
