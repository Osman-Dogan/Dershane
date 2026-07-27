"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { formatDate, getAllExams, getResultsForStudent, totalNet } from "@/lib/data";
import { getCurrentStudent } from "@/lib/student-session";
import { getStudentExamRanks, type ExamRank } from "@/lib/exam-ranks";
import type { Exam, ExamResult, Student } from "@/lib/types";

const perPage = 8;

export default function DenemelerimPage() {
  const [student, setStudent] = useState<Student | null>(null);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [ranks, setRanks] = useState<ExamRank[]>([]);
  const [filter, setFilter] = useState<"all" | "TYT" | "AYT">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    async function load() {
      const s = await getCurrentStudent();
      setStudent(s);
      if (!s) return;
      const [r, allExams, allRanks] = await Promise.all([
        getResultsForStudent(s.id),
        getAllExams(),
        getStudentExamRanks(),
      ]);
      setResults(r);
      setExams(allExams);
      setRanks(allRanks);
    }
    load();
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    return () => window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
  }, []);

  const rows = useMemo(() => {
    return results
      .map((r) => {
        const exam = exams.find((e) => e.id === r.examId);
        if (!exam) return null;
        const rank = ranks.find((rk) => rk.examId === exam.id);
        return { exam, result: r, total: totalNet(r), rank };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.exam.date.localeCompare(a.exam.date));
  }, [results, exams, ranks]);

  const filtered = useMemo(() => {
    let data = rows;
    if (filter !== "all") data = data.filter((r) => r.exam.type === filter);
    const q = query.toLocaleLowerCase("tr").trim();
    if (q) data = data.filter((r) => r.exam.name.toLocaleLowerCase("tr").includes(q));
    return data;
  }, [rows, filter, query]);

  const avg = rows.length > 0 ? Math.round((rows.reduce((s, r) => s + r.total, 0) / rows.length) * 10) / 10 : null;
  const best = rows.length > 0 ? [...rows].sort((a, b) => b.total - a.total)[0] : null;
  const worst = rows.length > 0 ? [...rows].sort((a, b) => a.total - b.total)[0] : null;

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const pageData = filtered.slice((page - 1) * perPage, page * perPage);

  if (!student) return null;

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Denemelerim</h1>
          <p className="text-xs text-slate-500 mt-0.5">Girdiğin tüm deneme sınavları ve sonuçları.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 text-xs">
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Toplam Deneme</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{rows.length}</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Ortalama Net</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{avg ?? "-"}</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">En Yüksek</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600">{best?.total.toFixed(1) ?? "-"}</span>
          <span className="text-[9px] text-slate-400 block truncate">{best?.exam.name ?? ""}</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">En Düşük</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600">{worst?.total.toFixed(1) ?? "-"}</span>
          <span className="text-[9px] text-slate-400 block truncate">{worst?.exam.name ?? ""}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
        <div className="flex items-center gap-0.5 border border-slate-300 bg-white p-0.5 font-mono">
          {(["all", "TYT", "AYT"] as const).map((f) => (
            <button
              key={f}
              onClick={() => { setFilter(f); setPage(1); }}
              className={filter === f ? "px-3 py-1 bg-slate-900 text-white font-bold" : "px-3 py-1 hover:bg-slate-100 text-slate-600"}
            >
              {f === "all" ? "Tümü" : f}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-auto sm:ml-auto">
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Deneme ara..."
            className="w-full sm:w-56 bg-slate-50 border border-slate-300 text-xs px-3 py-2 sm:py-1.5 pr-8 focus:outline-none focus:border-slate-900"
          />
          <Search className="w-3.5 h-3.5 absolute right-2 top-2.5 sm:top-2 text-slate-400" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-mono text-slate-500 uppercase">
                <th className="p-2.5">DENEME ADI</th>
                <th className="p-2.5">TÜR</th>
                <th className="p-2.5">TARİH</th>
                <th className="p-2.5">TR/MAT/SOS/FEN</th>
                <th className="p-2.5 text-right">TOPLAM</th>
                <th className="p-2.5 text-right">SIRA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageData.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-slate-500">Hiç deneme bulunamadı.</td>
                </tr>
              )}
              {pageData.map(({ exam, result, total, rank }) => (
                <tr key={exam.id} className="hover:bg-slate-50">
                  <td className="p-2.5 font-medium text-slate-900">
                    <Link href={`/ogrenci-panel/denemelerim/${exam.id}`} className="hover:underline">{exam.name}</Link>
                  </td>
                  <td className="p-2.5"><span className="bg-slate-100 border border-slate-200 px-1 py-0.5 text-slate-700 font-mono text-[10px]">{exam.type}</span></td>
                  <td className="p-2.5 font-mono text-slate-600">{formatDate(exam.date)}</td>
                  <td className="p-2.5 font-mono text-slate-600">{result.turkce} / {result.matematik} / {result.sosyal} / {result.fen}</td>
                  <td className="p-2.5 font-mono font-bold text-right text-slate-900">{total.toFixed(2)}</td>
                  <td className="p-2.5 font-mono text-right text-slate-600">{rank ? `${rank.rank}/${rank.participantCount}` : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-200 pt-3">
        <div>Toplam <strong className="text-slate-900">{filtered.length}</strong> deneme</div>
        <div className="flex items-center gap-1 font-mono">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">«</button>
          <span className="px-2 py-1 bg-slate-900 text-white font-bold">{page}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">»</button>
        </div>
      </div>
    </>
  );
}
