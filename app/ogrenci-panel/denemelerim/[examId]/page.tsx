"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { formatDate, getExamById, getResultsForStudent, totalNet } from "@/lib/data";
import { getCurrentStudent } from "@/lib/student-session";
import { getStudentExamRanks, type ExamRank } from "@/lib/exam-ranks";
import { getKarneForStudentExam, KARNE_EVENT, type KarneRecord } from "@/lib/karne";
import { topicPillClass } from "@/lib/topic-performance";
import type { Exam, ExamResult, Student } from "@/lib/types";

const DERS_LIST = [
  { key: "turkce" as const, label: "Türkçe", max: 40 },
  { key: "matematik" as const, label: "Matematik", max: 40 },
  { key: "sosyal" as const, label: "Sosyal Bilimler", max: 20 },
  { key: "fen" as const, label: "Fen Bilimleri", max: 20 },
];

export default function DenemeDetayPage() {
  const params = useParams<{ examId: string }>();
  const examId = params.examId;

  const [student, setStudent] = useState<Student | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [rank, setRank] = useState<ExamRank | null>(null);
  const [karne, setKarne] = useState<KarneRecord | null>(null);

  useEffect(() => {
    async function load() {
      const s = await getCurrentStudent();
      setStudent(s);
      if (!s) return;
      const [e, allResults, ranks, k] = await Promise.all([
        getExamById(examId),
        getResultsForStudent(s.id),
        getStudentExamRanks(),
        getKarneForStudentExam(examId, s.id),
      ]);
      setExam(e ?? null);
      setResult(allResults.find((r) => r.examId === examId) ?? null);
      setRank(ranks.find((rk) => rk.examId === examId) ?? null);
      setKarne(k ?? null);
    }
    load();
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    window.addEventListener(KARNE_EVENT, load);
    return () => {
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
      window.removeEventListener(KARNE_EVENT, load);
    };
  }, [examId]);

  const total = result ? totalNet(result) : null;

  const subjectRows = useMemo(() => {
    if (!result) return [];
    return DERS_LIST.map((d) => {
      const value = result[d.key];
      const pct = Math.min(100, Math.round((value / d.max) * 100));
      const topics = (karne?.topics ?? []).filter((t) => {
        const n = t.ders.toLocaleLowerCase("tr");
        if (d.key === "turkce") return n.includes("türkçe") || n.includes("turkce") || n.includes("edebiyat");
        if (d.key === "matematik") return n.includes("matemat") || n.includes("geometri");
        if (d.key === "fen") return n.includes("fizik") || n.includes("kimya") || n.includes("biyoloji") || n.includes("fen");
        return true;
      });
      return { key: d.key, label: d.label, value, pct, topics };
    });
  }, [result, karne]);

  if (!student) return null;

  if (!exam || !result) {
    return (
      <div className="text-sm text-slate-600">
        Sınav sonucu bulunamadı.{" "}
        <Link href="/ogrenci-panel/denemelerim" className="underline">Denemelerime dön</Link>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
        <Link href="/ogrenci-panel/denemelerim" className="p-2.5 -m-1 border border-slate-300 hover:bg-slate-100 text-slate-600 transition-colors shrink-0">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-slate-900">{exam.name}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{exam.type} · {formatDate(exam.date)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4 text-xs">
        <div className="bg-white border border-slate-200 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Toplam Net</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{total?.toFixed(2)}</span>
        </div>
        <div className="bg-white border border-slate-200 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Sınıf Sırası</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{rank ? `${rank.rank}/${rank.participantCount}` : "-"}</span>
        </div>
        <div className="bg-white border border-slate-200 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Sınıf Ortalaması</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{rank?.classAvg ?? "-"}</span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 p-4 space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">Ders Bazlı Sonuç</h2>
        <div className="space-y-4 text-xs">
          {subjectRows.map((s) => (
            <div key={s.key}>
              <div className="flex justify-between font-medium mb-1">
                <span className="text-slate-900 font-semibold">{s.label}</span>
                <span className="font-mono text-slate-600">%{s.pct} Başarı ({s.value} Net)</span>
              </div>
              <div className="h-1.5 bg-slate-200 border border-slate-300">
                <div className="h-full bg-slate-900 transition-[width] duration-300 ease-out" style={{ width: `${s.pct}%` }} />
              </div>
              {s.topics.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-1.5 text-[11px]">
                  {s.topics.map((t) => (
                    <span key={t.konu} className={`px-1.5 py-0.5 border font-mono ${topicPillClass(t.basari)}`}>
                      {t.konu} <span className="opacity-70">%{t.basari}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        {!karne && (
          <p className="text-[10px] text-slate-400 italic">Bu sınav için konu bazlı karne verisi yüklenmemiş.</p>
        )}
      </div>
    </>
  );
}
