"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { BarChart } from "@/components/ui/Charts";
import AccessDenied from "@/components/ui/AccessDenied";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { formatDate, getExamById, getResultsForExam, getStudents, totalNet } from "@/lib/data";
import { usePageAccess } from "@/lib/use-access";
import type { Exam } from "@/lib/types";

interface Row {
  sira: number;
  studentId: string;
  ad: string;
  toplam: number;
  turkce: number;
  matematik: number;
  sosyal: number;
  fen: number;
}

type SortKey = "sira" | "toplam" | "turkce" | "matematik" | "sosyal" | "fen";

export default function SinavDetayPage() {
  const acc = usePageAccess("denemeler");
  const params = useParams<{ id: string }>();
  const examId = params.id;

  const [exam, setExam] = useState<Exam | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "toplam", asc: false });

  useEffect(() => {
    async function load() {
      const [e, results, students] = await Promise.all([
        getExamById(examId),
        getResultsForExam(examId),
        getStudents(),
      ]);
      setExam(e ?? null);
      const baseRows = results.map((r) => {
        const student = students.find((s) => s.id === r.studentId);
        return {
          sira: 0,
          studentId: r.studentId,
          ad: student?.name ?? "Öğrenci",
          toplam: totalNet(r),
          turkce: r.turkce,
          matematik: r.matematik,
          sosyal: r.sosyal,
          fen: r.fen,
        };
      });
      baseRows.sort((a, b) => b.toplam - a.toplam);
      baseRows.forEach((r, i) => (r.sira = i + 1));
      setRows(baseRows);
      setLoaded(true);
    }
    load();
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    return () => window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
  }, [examId]);

  const sortedRows = useMemo(() => {
    const data = [...rows];
    data.sort((a, b) => {
      const va = a[sort.key];
      const vb = b[sort.key];
      return sort.asc ? va - vb : vb - va;
    });
    return data;
  }, [rows, sort]);

  const stats = useMemo(() => {
    if (rows.length === 0) return null;
    const totals = rows.map((r) => r.toplam);
    const avg = totals.reduce((a, b) => a + b, 0) / rows.length;
    const max = Math.max(...totals);
    const avgOf = (key: "turkce" | "matematik" | "sosyal" | "fen") =>
      Math.round((rows.reduce((sum, r) => sum + r[key], 0) / rows.length) * 10) / 10;
    const ranges = [0, 0, 0, 0, 0];
    for (const t of totals) {
      if (t < 20) ranges[0]++;
      else if (t < 40) ranges[1]++;
      else if (t < 60) ranges[2]++;
      else if (t < 80) ranges[3]++;
      else ranges[4]++;
    }
    return {
      avg: Math.round(avg * 10) / 10,
      max,
      ranges,
      subjectAvgs: [avgOf("turkce"), avgOf("matematik"), avgOf("sosyal"), avgOf("fen")],
    };
  }, [rows]);

  const toggleSort = (key: SortKey) =>
    setSort((prev) => (prev.key === key ? { key, asc: !prev.asc } : { key, asc: true }));

  const arrow = (key: SortKey) => (sort.key === key ? (sort.asc ? "↑" : "↓") : "↕");

  async function downloadResults() {
    if (!exam) return;
    const { downloadPdfReport } = await import("@/lib/pdf-report");
    downloadPdfReport({
      title: `${exam.name} — Sonuç Raporu`,
      subtitle: `${exam.type} — ${formatDate(exam.date)}`,
      meta: [
        { label: "Sınıf Ort.", value: String(stats?.avg ?? exam.avgNet ?? "-") },
        { label: "En Yüksek", value: String(stats?.max ?? "-") },
        { label: "Katılım", value: exam.participants ?? String(rows.length) },
      ],
      sections: [
        {
          columns: ["Sıra", "Öğrenci Adı", "Toplam Net", "Türkçe", "Matematik", "Sosyal", "Fen"],
          rows: (acc.isOwn ? sortedRows.filter((r) => acc.scopedStudentIds.has(r.studentId)) : sortedRows).map(
            (r) => [r.sira, r.ad, r.toplam, r.turkce, r.matematik, r.sosyal, r.fen]
          ),
        },
      ],
      filename: `${exam.name.replace(/\s+/g, "-")}-sonuclari.pdf`,
    });
  }

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  if (loaded && !exam) {
    return (
      <div className="text-sm text-slate-600">
        Deneme bulunamadı.{" "}
        <Link href="/sinavlar" className="underline">Denemeler listesine dön</Link>
      </div>
    );
  }

  if (!exam) return null;

  // "own": kapsam dışı sınıfın denemesine direkt URL ile de girilemez.
  if (acc.isOwn && !exam.classIds.some((id) => acc.scopedClassIds.includes(id))) {
    return <AccessDenied />;
  }

  const visibleRows = acc.isOwn ? sortedRows.filter((r) => acc.scopedStudentIds.has(r.studentId)) : sortedRows;

  const headers: { key: SortKey; label: string }[] = [
    { key: "toplam", label: "TOPLAM NET" },
    { key: "turkce", label: "TÜRKÇE" },
    { key: "matematik", label: "MATEMATİK" },
    { key: "sosyal", label: "SOSYAL" },
    { key: "fen", label: "FEN" },
  ];

  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <Link href="/sinavlar" className="p-2.5 -m-1 border border-slate-300 hover:bg-slate-100 text-slate-600 transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-slate-900">{exam.name}</h1>
            <p className="text-xs text-slate-500 mt-0.5">{formatDate(exam.date)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:gap-6 text-xs text-slate-600 font-mono">
          <div>
            <span className="text-slate-400">Sınıf Ort.:</span>{" "}
            <span className="font-bold text-slate-900">{stats?.avg ?? exam.avgNet ?? "-"}</span>
          </div>
          <div>
            <span className="text-slate-400">En Yüksek:</span>{" "}
            <span className="font-bold text-slate-900">{stats?.max ?? "-"}</span>
          </div>
          <div>
            <span className="text-slate-400">Katılım:</span>{" "}
            <span className="font-bold text-slate-900">{exam.participants ?? `${rows.length}`}</span>
          </div>
          <button
            onClick={downloadResults}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700 font-sans"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Sonuçları İndir</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-mono text-slate-500 uppercase">
                <th className="p-3 cursor-pointer select-none hover:text-slate-900" onClick={() => toggleSort("sira")}>
                  SIRA <span className="text-[10px] ml-1">{arrow("sira")}</span>
                </th>
                <th className="p-3">ÖĞRENCİ ADI</th>
                {headers.map((h) => (
                  <th key={h.key} className="p-3 cursor-pointer select-none hover:text-slate-900" onClick={() => toggleSort(h.key)}>
                    {h.label} <span className="text-[10px] ml-1">{arrow(h.key)}</span>
                  </th>
                ))}
                <th className="p-3 text-right">İŞLEM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-4 text-center text-slate-500">Bu deneme için sonuç girilmemiş.</td>
                </tr>
              )}
              {visibleRows.map((r) => (
                <tr key={r.studentId} className="hover:bg-slate-50 transition-colors">
                  <td className="p-3 font-mono text-slate-500">{r.sira}</td>
                  <td className="p-3 font-medium text-slate-900">
                    <Link href={`/ogrenci/${r.studentId}`} className="hover:underline">{r.ad}</Link>
                  </td>
                  <td className="p-3 font-mono font-bold text-slate-900">{r.toplam}</td>
                  <td className="p-3 font-mono text-slate-700">{r.turkce}</td>
                  <td className="p-3 font-mono text-slate-700">{r.matematik}</td>
                  <td className="p-3 font-mono text-slate-700">{r.sosyal}</td>
                  <td className="p-3 font-mono text-slate-700">{r.fen}</td>
                  <td className="p-3 text-right">
                    <Link href={`/sinavlar/${examId}/ogrenci/${r.studentId}`} className="text-slate-600 hover:text-slate-900 text-[11px] font-medium hover:underline">
                      Detay
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-slate-200 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2 mb-3">
              Net Aralığı Dağılımı
            </h3>
            <div className="h-40 sm:h-56">
              <BarChart labels={["0-20", "20-40", "40-60", "60-80", "80-100"]} values={stats.ranges} />
            </div>
          </div>
          <div className="lg:col-span-4 bg-white border border-slate-200 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2 mb-3">
              Ders Ortalamaları
            </h3>
            <div className="h-40 sm:h-56">
              <BarChart
                labels={["Türkçe", "Matematik", "Sosyal", "Fen"]}
                values={stats.subjectAvgs}
                colors={["#0f172a", "#334155", "#64748b", "#94a3b8"]}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
