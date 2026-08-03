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

  function avgScoreCls(avg?: number): string {
    if (avg === undefined) return "text-secondary";
    if (avg >= 60) return "text-olive";
    if (avg >= 40) return "text-amber-700";
    return "text-bordo";
  }

  function attendanceCls(participants?: string): string {
    if (!participants) return "text-secondary";
    const [a, b] = participants.split("/").map((n) => parseInt(n.trim(), 10));
    return a === b ? "text-olive font-medium" : "text-amber-700 font-medium";
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-primary tracking-tight">Denemeler</h1>
          <p className="text-sm text-secondary mt-0.5">Tüm denemeleri görüntüleyin ve yeni sonuçlar yükleyin.</p>
        </div>
        {canUpload && (
          <Link
            href="/sinavlar/upload"
            className="flex items-center justify-center gap-1.5 px-5 py-2.5 bg-olive text-white font-semibold hover:bg-opacity-90 text-sm rounded-full shadow-soft transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>Deneme Sonucu Yükle</span>
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-0.5 border border-border bg-card p-1 rounded-full text-xs">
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
              className={grade === g.value ? "px-3 py-1.5 bg-sage text-olive font-semibold rounded-full" : "px-3 py-1.5 hover:bg-background text-secondary rounded-full"}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5 border border-border bg-card p-1 rounded-full text-xs">
          {[
            { value: "all", label: "Tümü" },
            { value: "TYT", label: "TYT" },
            { value: "AYT", label: "AYT" },
          ].map((t) => (
            <button
              key={t.value}
              onClick={() => { setType(t.value); setPage(1); }}
              className={type === t.value ? "px-3 py-1.5 bg-sage text-olive font-semibold rounded-full" : "px-3 py-1.5 hover:bg-background text-secondary rounded-full"}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-auto sm:ml-auto sm:max-w-[280px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone" />
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Deneme adı ara..."
            className="w-full bg-card border border-border text-sm pl-10 pr-4 py-2.5 rounded-full focus:outline-none focus:border-teal transition-colors"
          />
        </div>
      </div>

      {/* Mobil/tablet: kart görünümü */}
      <div className="lg:hidden space-y-2">
        {pageData.length === 0 && (
          <p className="bg-card border border-border rounded-xl p-4 text-center text-secondary text-xs">Hiç deneme bulunamadı.</p>
        )}
        {pageData.map((exam) => (
          <div key={exam.id} className="bg-card border border-border p-3 space-y-2 text-xs rounded-xl">
            <Link href={`/sinavlar/${exam.id}`} className="font-semibold text-primary hover:underline text-sm block">
              {exam.name}
            </Link>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              <div><span className="text-stone">Sınıflar: </span><span className="text-secondary">{examClassNames(exam)}</span></div>
              <div><span className="text-stone">Tarih: </span><span className="text-secondary">{formatDate(exam.date)}</span></div>
              <div><span className="text-stone">Katılımcı: </span><span className={attendanceCls(exam.participants)}>{exam.participants ?? "-"}</span></div>
              <div><span className="text-stone">Ort. Net: </span><span className={`font-bold ${avgScoreCls(exam.avgNet)}`}>{exam.avgNet?.toFixed(1) ?? "-"}</span></div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1 border-t border-background">
              <button onClick={() => downloadExamResults(exam)} className="flex items-center gap-1 text-secondary hover:text-primary text-[11px] font-medium p-1.5 -m-1.5">
                <Download className="w-3.5 h-3.5" /><span>Sonuçlar</span>
              </button>
              <button onClick={() => downloadExamPdf(exam)} className="flex items-center gap-1 text-secondary hover:text-primary text-[11px] font-medium p-1.5 -m-1.5">
                <FileText className="w-3.5 h-3.5" /><span>Deneme PDF</span>
              </button>
              <button onClick={() => downloadKarneler(exam)} className="flex items-center gap-1 text-secondary hover:text-primary text-[11px] font-medium p-1.5 -m-1.5">
                <Archive className="w-3.5 h-3.5" /><span>Karneler</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden lg:block bg-card border border-border rounded-2xl shadow-soft overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-background border-b border-border text-secondary uppercase text-[11px] tracking-wide">
              <th className="p-3.5 font-semibold">Deneme Adı</th>
              <th className="p-3.5 font-semibold">Tarih</th>
              <th className="p-3.5 font-semibold">Katılımcı</th>
              <th className="p-3.5 text-right font-semibold">Ortalama Net</th>
              <th className="p-3.5 text-right font-semibold">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-background">
            {pageData.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-secondary">Hiç deneme bulunamadı.</td>
              </tr>
            )}
            {pageData.map((exam) => (
              <tr key={exam.id} className="hover:bg-background transition-colors">
                <td className="p-3.5">
                  <Link href={`/sinavlar/${exam.id}`} className="font-semibold text-primary hover:underline">
                    {exam.name}
                  </Link>
                  <div className="text-[11px] text-stone">{examClassNames(exam)}</div>
                </td>
                <td className="p-3.5 text-secondary">{formatDate(exam.date)}</td>
                <td className="p-3.5"><span className={attendanceCls(exam.participants)}>{exam.participants ?? "-"}</span></td>
                <td className="p-3.5 text-right"><span className={`font-bold ${avgScoreCls(exam.avgNet)}`}>{exam.avgNet?.toFixed(1) ?? "-"}</span></td>
                <td className="p-3.5 text-right whitespace-nowrap">
                  <button
                    onClick={() => downloadExamResults(exam)}
                    title="Sonuçları PDF indir"
                    className="inline-flex items-center gap-1 text-secondary hover:text-primary text-[11px] font-medium mr-3"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Sonuçlar</span>
                  </button>
                  <button
                    onClick={() => downloadExamPdf(exam)}
                    title="Deneme PDF'ini indir"
                    className="inline-flex items-center gap-1 text-secondary hover:text-primary text-[11px] font-medium mr-3"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Deneme PDF</span>
                  </button>
                  <button
                    onClick={() => downloadKarneler(exam)}
                    title="Tüm öğrenci karnelerini ZIP olarak indir"
                    className="inline-flex items-center gap-1 text-secondary hover:text-primary text-[11px] font-medium"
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
        <div className="flex items-center justify-between text-xs text-secondary pt-1">
          <div>
            Toplam <strong className="text-primary">{filtered.length}</strong> deneme
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => setPage(Math.max(safePage - 1, 1))} className="w-9 h-9 flex items-center justify-center border border-border bg-card text-secondary hover:bg-background rounded-full">‹</button>
            <span className="w-9 h-9 flex items-center justify-center bg-primary text-white font-bold rounded-full">{safePage}</span>
            <button onClick={() => setPage(Math.min(safePage + 1, totalPages))} className="w-9 h-9 flex items-center justify-center border border-border bg-card text-secondary hover:bg-background rounded-full">›</button>
          </div>
        </div>
      )}
    </>
  );
}
