"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Archive, Download, FileText, Search, Upload } from "lucide-react";
import AccessDenied from "@/components/ui/AccessDenied";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { examClassNames, examGrades, formatDate, getAllExams, getResultsForExam, getStudents, totalNet } from "@/lib/data";
import { downloadBlob, downloadKarnesZip, getExamPdf } from "@/lib/exam-files";
import { getAccess } from "@/lib/permissions";
import { usePageAccess } from "@/lib/use-access";
import type { Exam } from "@/lib/types";

async function downloadExamPdf(exam: Exam) {
  const record = await getExamPdf(exam.id);
  if (!record) {
    alert(`"${exam.name}" denemesi için yüklenmiş bir PDF bulunamadı.`);
    return;
  }
  downloadBlob(record.blob, record.fileName);
}

async function downloadKarneler(exam: Exam) {
  const count = await downloadKarnesZip(exam.id, exam.name);
  if (count === 0) {
    alert(`"${exam.name}" denemesi için yüklenmiş öğrenci karnesi bulunamadı.`);
  }
}

async function downloadExamResults(exam: Exam) {
  const [results, students] = await Promise.all([getResultsForExam(exam.id), getStudents()]);
  const rows = results
    .map((r) => ({
      ad: students.find((s) => s.id === r.studentId)?.name ?? "Öğrenci",
      toplam: totalNet(r),
      turkce: r.turkce,
      matematik: r.matematik,
      sosyal: r.sosyal,
      fen: r.fen,
    }))
    .sort((a, b) => b.toplam - a.toplam);

  const { downloadPdfReport } = await import("@/lib/pdf-report");
  downloadPdfReport({
    title: `${exam.name} — Sonuç Raporu`,
    subtitle: `${exam.type} — ${formatDate(exam.date)}`,
    meta: [
      { label: "Ortalama Net", value: String(exam.avgNet ?? "-") },
      { label: "Katılım", value: exam.participants ?? String(rows.length) },
    ],
    sections: [
      {
        columns: ["Sıra", "Öğrenci Adı", "Toplam Net", "Türkçe", "Matematik", "Sosyal", "Fen"],
        rows: rows.map((r, i) => [i + 1, r.ad, r.toplam, r.turkce, r.matematik, r.sosyal, r.fen]),
      },
    ],
    filename: `${exam.name.replace(/\s+/g, "-")}-sonuclari.pdf`,
  });
}

export default function SinavlarPage() {
  const acc = usePageAccess("denemeler");
  const [exams, setExams] = useState<Exam[]>([]);
  const [grade, setGrade] = useState("all");
  const [type, setType] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [canUpload, setCanUpload] = useState(false);
  const perPage = 10;

  useEffect(() => {
    const load = () => getAllExams().then(setExams);
    load();
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    return () => window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
  }, []);

  useEffect(() => {
    getAccess("denemeYukle").then((lvl) => setCanUpload(lvl !== "none"));
  }, []);

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  const scoped = new Set(acc.scopedClassIds);

  const filtered = exams.filter((e) => {
    // "own": sadece öğretmenin kapsamındaki sınıfların girdiği denemeler.
    if (acc.isOwn && !e.classIds.some((id) => scoped.has(id))) return false;
    if (grade !== "all" && !examGrades(e).includes(parseInt(grade, 10))) return false;
    if (type !== "all" && e.type !== type) return false;
    if (query.trim() && !e.name.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr").trim())) return false;
    return true;
  });

  const totalPages = Math.max(Math.ceil(filtered.length / perPage), 1);
  const safePage = Math.min(page, totalPages);
  const pageData = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Denemeler</h1>
        {canUpload && (
          <Link
            href="/sinavlar/upload"
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-1.5 bg-slate-900 text-white font-medium hover:bg-slate-800 text-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Deneme Sonucu Yükle</span>
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
        <div className="flex items-center gap-1 border border-slate-300 bg-white p-1 font-mono">
          {[
            { value: "all", label: "Tümü" },
            { value: "9", label: "9" },
            { value: "10", label: "10" },
            { value: "11", label: "11" },
            { value: "12", label: "12" },
          ].map((g) => (
            <button
              key={g.value}
              onClick={() => { setGrade(g.value); setPage(1); }}
              className={grade === g.value ? "px-3 py-2 sm:py-1 bg-slate-900 text-white font-bold" : "px-3 py-2 sm:py-1 hover:bg-slate-100 text-slate-600"}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 border border-slate-300 bg-white p-1 font-mono">
          {[
            { value: "all", label: "Tümü" },
            { value: "TYT", label: "TYT" },
            { value: "AYT", label: "AYT" },
          ].map((t) => (
            <button
              key={t.value}
              onClick={() => { setType(t.value); setPage(1); }}
              className={type === t.value ? "px-3 py-2 sm:py-1 bg-slate-900 text-white font-bold" : "px-3 py-2 sm:py-1 hover:bg-slate-100 text-slate-600"}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-auto sm:ml-auto">
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Deneme adı ara..."
            className="w-full sm:w-56 bg-slate-50 border border-slate-300 text-xs px-3 py-2 sm:py-1.5 pr-8 focus:outline-none focus:border-slate-900"
          />
          <Search className="w-3.5 h-3.5 absolute right-2 top-2.5 sm:top-2 text-slate-400" />
        </div>
      </div>

      {/* Mobil/tablet: kart görünümü */}
      <div className="lg:hidden space-y-2">
        {pageData.length === 0 && (
          <p className="bg-white border border-slate-200 p-4 text-center text-slate-500 text-xs">Hiç deneme bulunamadı.</p>
        )}
        {pageData.map((exam) => (
          <div key={exam.id} className="bg-white border border-slate-200 p-3 space-y-2 text-xs">
            <Link href={`/sinavlar/${exam.id}`} className="font-semibold text-slate-900 hover:underline text-sm block">
              {exam.name}
            </Link>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              <div><span className="text-slate-400">Sınıflar: </span><span className="font-mono text-slate-600">{examClassNames(exam)}</span></div>
              <div><span className="text-slate-400">Tarih: </span><span className="font-mono text-slate-600">{formatDate(exam.date)}</span></div>
              <div><span className="text-slate-400">Katılımcı: </span><span className="font-mono text-slate-700">{exam.participants ?? "-"}</span></div>
              <div><span className="text-slate-400">Ort. Net: </span><span className="font-mono font-bold text-slate-900">{exam.avgNet?.toFixed(1) ?? "-"}</span></div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
              <button onClick={() => downloadExamResults(exam)} className="flex items-center gap-1 text-slate-600 hover:text-slate-900 text-[11px] font-medium p-1.5 -m-1.5">
                <Download className="w-3.5 h-3.5" /><span>Sonuçlar</span>
              </button>
              <button onClick={() => downloadExamPdf(exam)} className="flex items-center gap-1 text-slate-600 hover:text-slate-900 text-[11px] font-medium p-1.5 -m-1.5">
                <FileText className="w-3.5 h-3.5" /><span>Deneme PDF</span>
              </button>
              <button onClick={() => downloadKarneler(exam)} className="flex items-center gap-1 text-slate-600 hover:text-slate-900 text-[11px] font-medium p-1.5 -m-1.5">
                <Archive className="w-3.5 h-3.5" /><span>Karneler</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden lg:block bg-white border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 font-mono text-slate-500 uppercase">
              <th className="p-3">DENEME ADI</th>
              <th className="p-3">SINIFLAR</th>
              <th className="p-3">TARİH</th>
              <th className="p-3">KATILIMCI</th>
              <th className="p-3">ORTALAMA NET</th>
              <th className="p-3 text-right">İŞLEM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageData.length === 0 && (
              <tr>
                <td colSpan={6} className="p-4 text-center text-slate-500">Hiç deneme bulunamadı.</td>
              </tr>
            )}
            {pageData.map((exam) => (
              <tr key={exam.id} className="hover:bg-slate-50 transition-colors">
                <td className="p-3">
                  <Link href={`/sinavlar/${exam.id}`} className="font-semibold text-slate-900 hover:underline">
                    {exam.name}
                  </Link>
                </td>
                <td className="p-3 font-mono text-slate-600 text-[11px]">{examClassNames(exam)}</td>
                <td className="p-3 text-slate-600 font-mono">{formatDate(exam.date)}</td>
                <td className="p-3 font-mono text-slate-700">{exam.participants ?? "-"}</td>
                <td className="p-3 font-mono font-bold text-slate-900">{exam.avgNet?.toFixed(1) ?? "-"}</td>
                <td className="p-3 text-right whitespace-nowrap">
                  <button
                    onClick={() => downloadExamResults(exam)}
                    title="Sonuçları PDF indir"
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 text-[11px] font-medium mr-2"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Sonuçlar</span>
                  </button>
                  <button
                    onClick={() => downloadExamPdf(exam)}
                    title="Deneme PDF'ini indir"
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 text-[11px] font-medium mr-2"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Deneme PDF</span>
                  </button>
                  <button
                    onClick={() => downloadKarneler(exam)}
                    title="Tüm öğrenci karnelerini ZIP olarak indir"
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 text-[11px] font-medium"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Karneler (ZIP)</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filtered.length > perPage && (
        <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-200 pt-3">
          <div>
            Toplam <strong className="text-slate-900">{filtered.length}</strong> deneme
          </div>
          <div className="flex items-center gap-1 font-mono">
            <button onClick={() => setPage(Math.max(safePage - 1, 1))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">«</button>
            <span className="px-2 py-1 bg-slate-900 text-white font-bold">{safePage}</span>
            <button onClick={() => setPage(Math.min(safePage + 1, totalPages))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">»</button>
          </div>
        </div>
      )}
    </>
  );
}
