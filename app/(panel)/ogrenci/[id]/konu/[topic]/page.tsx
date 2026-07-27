"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CalendarPlus,
  Clock,
  Download,
  LineChart as LineChartIcon,
  List,
  Video,
} from "lucide-react";
import { LineChart } from "@/components/ui/Charts";
import AccessDenied from "@/components/ui/AccessDenied";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { formatDate, getAllExams, getStudents } from "@/lib/data";
import { usePageAccess } from "@/lib/use-access";
import { TOPIC_DATA } from "@/lib/topic-performance";
import type { Exam, Student } from "@/lib/types";

const RESOURCE_ICON = { book: BookOpen, clock: Clock, video: Video };

function status(pct: number): { label: string; color: string; bar: string } {
  if (pct < 50) return { label: "Acil Müdahale", color: "text-red-600", bar: "#dc2626" };
  if (pct < 70) return { label: "Gelişime Açık", color: "text-amber-600", bar: "#d97706" };
  return { label: "İyi Seviye", color: "text-emerald-600", bar: "#059669" };
}

export default function KonuDetayPage() {
  const acc = usePageAccess("ogrenciProfil");
  const params = useParams<{ id: string; topic: string }>();
  const studentId = params.id;
  const topicName = decodeURIComponent(params.topic ?? "");
  const [student, setStudent] = useState<Student | undefined>(undefined);
  const topic = TOPIC_DATA[topicName];

  const [exams, setExams] = useState<Exam[]>([]);
  useEffect(() => {
    const load = () => getAllExams().then(setExams);
    load();
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    return () => window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
  }, []);
  useEffect(() => {
    getStudents().then((list) => setStudent(list.find((s) => s.id === studentId)));
  }, [studentId]);
  const examById = useMemo(() => {
    const map = new Map<string, Exam>();
    for (const e of exams) map.set(e.id, e);
    return map;
  }, [exams]);

  const diffFromClass = useMemo(() => {
    if (!topic) return 0;
    return topic.successPct - topic.classAvg;
  }, [topic]);

  const bestWorst = useMemo(() => {
    if (!topic) return { best: null, worst: null };
    const sorted = [...topic.history].sort((a, b) => b.basari - a.basari);
    return { best: sorted[0], worst: sorted[sorted.length - 1] };
  }, [topic]);

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;
  // "own": kapsam dışı öğrencinin konu detayı direkt URL ile de açılamaz.
  if (acc.isOwn && !acc.scopedStudentIds.has(studentId)) return <AccessDenied />;

  if (!student || !topic) {
    return (
      <div className="text-sm text-slate-600">
        Konu detayı bulunamadı.{" "}
        <Link href={student ? `/ogrenci/${student.id}` : "/siniflar"} className="underline">
          Öğrenci profiline dön
        </Link>
      </div>
    );
  }

  const st = status(topic.successPct);
  const trendUp = topic.trendPct >= 0;
  const chartLabels = topic.history.map((h) => examById.get(String(h.examId))?.name ?? `#${h.examId}`);
  const chartValues = topic.history.map((h) => h.basari);

  async function downloadTopicReport() {
    if (!student) return;
    const { downloadPdfReport } = await import("@/lib/pdf-report");
    downloadPdfReport({
      title: `${topicName} — Konu Detay Raporu`,
      subtitle: `${student.name} — ${topic.ders} — ${st.label}`,
      meta: [
        { label: "Genel Başarı", value: `%${topic.successPct}` },
        { label: "Toplam Soru", value: String(topic.totalQuestion) },
        { label: "Sınıf Ortalaması", value: `%${topic.classAvg}` },
      ],
      sections: [
        {
          heading: "Sınav Geçmişi",
          columns: ["Sınav Adı", "Tarih", "Soru", "Doğru", "Yanlış", "Boş", "Başarı"],
          rows: topic.history.map((h) => {
            const exam = examById.get(String(h.examId));
            return [
              exam?.name ?? `#${h.examId}`,
              exam ? formatDate(exam.date) : "-",
              String(h.soru),
              String(h.dogru),
              String(h.yanlis),
              String(h.bos),
              `%${h.basari}`,
            ];
          }),
        },
      ],
      filename: `${student.name.replace(/\s+/g, "-")}-${topicName.replace(/\s+/g, "-")}-rapor.pdf`,
    });
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <Link
          href={`/ogrenci/${student.id}`}
          className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 border border-slate-300 px-3 py-1.5 hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Geri Dön</span>
        </Link>
        <div className="text-xs text-slate-400">/</div>
        <Link href={`/ogrenci/${student.id}`} className="text-xs text-slate-500 hover:text-slate-900 hover:underline">
          Öğrenci Profili
        </Link>
        <span className="text-xs text-slate-400">/</span>
        <span className="text-xs font-bold text-slate-900">{topicName} Detayı</span>
      </div>

      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-slate-900">{topicName}</h1>
            <span className="bg-slate-100 border border-slate-200 text-slate-600 text-xs px-2 py-0.5 font-mono">{topic.ders}</span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {student.name}&apos;ın {topicName} konusundaki tüm sınav performansları
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={downloadTopicReport}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Rapor İndir</span>
          </button>
          <button
            onClick={() => alert("Etüt planı oluşturuluyor...")}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white font-medium hover:bg-slate-800"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Etüt Planı Oluştur</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 text-xs">
        <div className="bg-white border border-slate-200 border-l-[3px] p-4 space-y-1" style={{ borderLeftColor: st.bar }}>
          <span className="text-slate-500 font-medium block">Genel Başarı</span>
          <div className="flex items-baseline gap-2">
            <span className={`text-2xl font-bold font-mono ${st.color}`}>%{topic.successPct}</span>
            <span className={`font-mono text-[11px] font-semibold ${st.color}`}>
              {topic.successPct < 70 ? "▼" : "▲"} {st.label}
            </span>
          </div>
          <div className="h-2 bg-slate-200 border border-slate-300">
            <div className="h-full transition-[width] duration-300 ease-out" style={{ width: `${topic.successPct}%`, background: st.bar }}></div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 border-l-[3px] p-4 space-y-1" style={{ borderLeftColor: st.bar }}>
          <span className="text-slate-500 font-medium block">Toplam Soru</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900">{topic.totalQuestion}</span>
            <span className="text-slate-500 font-mono text-[11px]">{topic.history.length} sınavda</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 border-l-[3px] p-4 space-y-1" style={{ borderLeftColor: st.bar }}>
          <span className="text-slate-500 font-medium block">Doğru / Yanlış / Boş</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-emerald-600">{topic.dogru}</span>
            <span className="text-slate-400 font-mono text-[11px]">/</span>
            <span className="text-2xl font-bold font-mono text-red-600">{topic.yanlis}</span>
            <span className="text-slate-400 font-mono text-[11px]">/</span>
            <span className="text-2xl font-bold font-mono text-slate-400">{topic.bos}</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 border-l-[3px] p-4 space-y-1" style={{ borderLeftColor: st.bar }}>
          <span className="text-slate-500 font-medium block">Trend</span>
          <div className="flex items-baseline gap-2">
            <span className={`text-2xl font-bold font-mono ${trendUp ? "text-emerald-600" : "text-red-600"}`}>
              {trendUp ? "▲" : "▼"} %{Math.abs(topic.trendPct)}
            </span>
            <span className="text-slate-500 font-mono text-[11px]">İlk / son sınav</span>
          </div>
          <span className="text-[10px] text-slate-400">{trendUp ? "Yükseliş trendinde" : "Düşüş trendinde"}</span>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 bg-white border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <LineChartIcon className="w-4 h-4 text-slate-700" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Zaman İçinde Performans</h2>
            </div>
          </div>
          <div className="h-64">
            <LineChart labels={chartLabels} values={chartValues} color={st.bar} />
          </div>
        </div>

        <div className="col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">Konu Durumu</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Durum</span>
                <span className={`font-bold ${st.color}`}>{st.label}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sınıf Ortalaması</span>
                <span className="font-bold text-slate-900">%{topic.classAvg}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Öğrenciden Fark</span>
                <span className={`font-bold ${diffFromClass >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                  {diffFromClass >= 0 ? "+" : ""}
                  {diffFromClass}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">En İyi Sınav</span>
                <span className="font-bold text-slate-900">
                  %{bestWorst.best?.basari} ({examById.get(String(bestWorst.best?.examId ?? ""))?.name ?? "-"})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">En Kötü Sınav</span>
                <span className="font-bold text-red-600">
                  %{bestWorst.worst?.basari} ({examById.get(String(bestWorst.worst?.examId ?? ""))?.name ?? "-"})
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">Öneriler</h3>
            <div className="space-y-2 text-xs">
              {topic.resources.map((r) => {
                const Icon = RESOURCE_ICON[r.icon];
                return (
                  <div key={r.title} className="flex items-start gap-2 p-2 bg-slate-50 border border-slate-200">
                    <Icon className="w-4 h-4 text-slate-600 mt-0.5" />
                    <div>
                      <div className="font-medium text-slate-900">{r.title}</div>
                      <div className="text-[10px] text-slate-500">{r.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <List className="w-4 h-4 text-slate-700" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Sınav Geçmişi</h2>
          </div>
          <span className="text-[10px] font-mono text-slate-500">{topic.history.length} sınav</span>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-slate-50 border-y border-slate-200 font-mono text-slate-500 uppercase">
              <th className="p-2">SINAV ADI</th>
              <th className="p-2">TARİH</th>
              <th className="p-2">SORU</th>
              <th className="p-2">DOĞRU</th>
              <th className="p-2">YANLIŞ</th>
              <th className="p-2">BOŞ</th>
              <th className="p-2 text-right">BAŞARI</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {topic.history.map((h) => {
              const exam = examById.get(String(h.examId));
              return (
                <tr key={h.examId} className="hover:bg-slate-50 transition-colors">
                  <td className="p-2 font-semibold text-slate-900">
                    {exam ? (
                      <Link href={`/sinavlar/${exam.id}`} className="hover:underline hover:text-slate-700">
                        {exam.name}
                      </Link>
                    ) : (
                      `#${h.examId}`
                    )}
                  </td>
                  <td className="p-2 text-slate-600 font-mono">{exam ? formatDate(exam.date) : "-"}</td>
                  <td className="p-2 font-mono text-slate-700">{h.soru}</td>
                  <td className="p-2 font-mono text-emerald-600 font-bold">{h.dogru}</td>
                  <td className="p-2 font-mono text-red-600">{h.yanlis}</td>
                  <td className="p-2 font-mono text-slate-400">{h.bos}</td>
                  <td className={`p-2 font-mono font-bold text-right ${h.basari < 50 ? "text-red-600" : h.basari < 70 ? "text-amber-600" : "text-emerald-600"}`}>
                    %{h.basari}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
