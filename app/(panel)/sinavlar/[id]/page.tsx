"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, BarChart2, Download } from "lucide-react";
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
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/sinavlar" className="p-2 border border-border hover:bg-background text-secondary transition-colors rounded-xl">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-primary">{exam.name}</h1>
            <p className="text-xs text-secondary mt-0.5">{formatDate(exam.date)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:gap-6 text-xs text-secondary">
          <div>
            <span className="text-stone">Sınıf Ort.:</span>{" "}
            <span className="font-bold text-primary">{stats?.avg ?? exam.avgNet ?? "-"}</span>
          </div>
          <div>
            <span className="text-stone">En Yüksek:</span>{" "}
            <span className="font-bold text-primary">{stats?.max ?? "-"}</span>
          </div>
          <div>
            <span className="text-stone">Katılım:</span>{" "}
            <span className="font-bold text-primary">{exam.participants ?? `${rows.length}`}</span>
          </div>
          <button
            onClick={downloadResults}
            className="flex items-center gap-1.5 px-4 py-2 border border-border bg-card hover:bg-background font-medium text-primary text-xs rounded-full transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Sonuçları İndir</span>
          </button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-background border-b border-border text-secondary uppercase text-[11px] tracking-wide">
                <th className="p-3.5 cursor-pointer select-none hover:text-primary font-semibold" onClick={() => toggleSort("sira")}>
                  Sıra <span className="text-[10px] ml-1">{arrow("sira")}</span>
                </th>
                <th className="p-3.5 font-semibold">Öğrenci Adı</th>
                {headers.map((h) => (
                  <th key={h.key} className="p-3.5 cursor-pointer select-none hover:text-primary font-semibold" onClick={() => toggleSort(h.key)}>
                    {h.label} <span className="text-[10px] ml-1">{arrow(h.key)}</span>
                  </th>
                ))}
                <th className="p-3.5 text-right font-semibold">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background">
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-4 text-center text-secondary">Bu deneme için sonuç girilmemiş.</td>
                </tr>
              )}
              {visibleRows.map((r) => (
                <tr key={r.studentId} className="hover:bg-background transition-colors">
                  <td className="p-3.5 text-secondary">{r.sira}</td>
                  <td className="p-3.5 font-medium text-primary">
                    <Link href={`/ogrenci/${r.studentId}`} className="hover:underline">{r.ad}</Link>
                  </td>
                  <td className="p-3.5 font-bold text-primary">{r.toplam}</td>
                  <td className="p-3.5 text-secondary">{r.turkce}</td>
                  <td className="p-3.5 text-secondary">{r.matematik}</td>
                  <td className="p-3.5 text-secondary">{r.sosyal}</td>
                  <td className="p-3.5 text-secondary">{r.fen}</td>
                  <td className="p-3.5 text-right">
                    <Link href={`/sinavlar/${examId}/ogrenci/${r.studentId}`} className="text-secondary hover:text-primary text-[11px] font-medium hover:underline">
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
          <div className="lg:col-span-8 bg-card border border-border p-6 rounded-2xl shadow-soft">
            <h3 className="text-sm font-semibold text-primary border-b border-border pb-3 mb-3 flex items-center gap-2">
              <BarChart2 className="w-[18px] h-[18px] text-teal" />
              Net Aralığı Dağılımı
            </h3>
            <div className="h-40 sm:h-56">
              <BarChart labels={["0-20", "20-40", "40-60", "60-80", "80-100"]} values={stats.ranges} colors={Array(5).fill("#4A5B4E")} />
            </div>
          </div>
          <div className="lg:col-span-4 bg-card border border-border p-6 rounded-2xl shadow-soft">
            <h3 className="text-sm font-semibold text-primary border-b border-border pb-3 mb-3 flex items-center gap-2">
              <BarChart2 className="w-[18px] h-[18px] text-teal" />
              Ders Ortalamaları
            </h3>
            <div className="h-40 sm:h-56">
              <BarChart
                labels={["Türkçe", "Matematik", "Sosyal", "Fen"]}
                values={stats.subjectAvgs}
                colors={["#4A6A6A", "#4A5B4E", "#D1E0D5", "#B5B5B5"]}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
