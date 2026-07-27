"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { GroupedBarChart } from "@/components/ui/Charts";
import AccessDenied from "@/components/ui/AccessDenied";
import { usePageAccess } from "@/lib/use-access";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { className, formatDate, getExamById, getResultsForExam, getStudents, totalNet } from "@/lib/data";
import { getKarneForStudentExam, KARNE_EVENT } from "@/lib/karne";
import { getKarneForExam, type KarneRow } from "@/lib/topic-performance";
import type { Exam, ExamResult, Student } from "@/lib/types";

function durumFor(basari: number): KarneRow["durum"] {
  if (basari >= 70) return "İyi";
  if (basari >= 50) return "Orta";
  return "Zayıf";
}

export default function OgrenciSinavPerformansiPage() {
  const acc = usePageAccess("denemeler");
  const params = useParams<{ id: string; studentId: string }>();
  const examId = params.id;
  const studentId = params.studentId;

  const [exam, setExam] = useState<Exam | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [results, setResults] = useState<ExamResult[]>([]);

  const [uploadedKarneTopics, setUploadedKarneTopics] = useState<KarneRow[] | null>(null);

  useEffect(() => {
    async function load() {
      const [e, r, students, uploaded] = await Promise.all([
        getExamById(examId),
        getResultsForExam(examId),
        getStudents(),
        getKarneForStudentExam(examId, studentId),
      ]);
      setExam(e ?? null);
      setResults(r);
      setStudent(students.find((s) => s.id === studentId) ?? null);
      setUploadedKarneTopics(
        uploaded && uploaded.topics.length > 0
          ? uploaded.topics.map((t) => ({ ders: t.ders, konu: t.konu, basari: t.basari, durum: durumFor(t.basari) }))
          : null
      );
    }
    load();
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    window.addEventListener(KARNE_EVENT, load);
    return () => {
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
      window.removeEventListener(KARNE_EVENT, load);
    };
  }, [examId, studentId]);

  const ranked = useMemo(() => {
    return results
      .map((r) => ({ ...r, toplam: totalNet(r) }))
      .sort((a, b) => b.toplam - a.toplam)
      .map((r, i) => ({ ...r, sira: i + 1 }));
  }, [results]);

  const myResult = ranked.find((r) => r.studentId === studentId);

  const classStats = useMemo(() => {
    if (results.length === 0) return null;
    const avgOf = (key: "turkce" | "matematik" | "sosyal" | "fen") =>
      Math.round((results.reduce((sum, r) => sum + r[key], 0) / results.length) * 10) / 10;
    const avgToplam = Math.round((ranked.reduce((sum, r) => sum + r.toplam, 0) / ranked.length) * 10) / 10;
    return {
      avgToplam,
      subjectAvgs: { turkce: avgOf("turkce"), matematik: avgOf("matematik"), sosyal: avgOf("sosyal"), fen: avgOf("fen") },
    };
  }, [results, ranked]);

  const karne = useMemo(
    () => uploadedKarneTopics ?? getKarneForExam(examId),
    [uploadedKarneTopics, examId]
  );

  async function downloadStudentExamReport() {
    if (!student || !exam || !myResult || !classStats) return;
    const { downloadPdfReport } = await import("@/lib/pdf-report");
    downloadPdfReport({
      title: `${student.name} — ${exam.name}`,
      subtitle: `${className(student.classId)} · #${student.schoolNo} — ${formatDate(exam.date)}`,
      meta: [
        { label: "Sınavdaki Sırası", value: `${myResult.sira}. sırada` },
        { label: "Toplam Net", value: String(myResult.toplam) },
        { label: "Sınıf Ortalaması", value: String(classStats.avgToplam) },
      ],
      sections: [
        {
          heading: "Sınav Sonuçları",
          columns: ["Türkçe", "Matematik", "Sosyal", "Fen", "Toplam"],
          rows: [[myResult.turkce, myResult.matematik, myResult.sosyal, myResult.fen, myResult.toplam]],
        },
        ...(karne
          ? [
              {
                heading: "Sınav Sonuç Karnesi",
                columns: ["Ders", "Konu", "Başarı", "Durum"],
                rows: karne.map((k) => [k.ders, k.konu, `%${k.basari}`, k.durum]),
              },
            ]
          : []),
      ],
      filename: `${student.name.replace(/\s+/g, "-")}-${exam.name.replace(/\s+/g, "-")}.pdf`,
    });
  }

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  if (!student) {
    return (
      <div className="text-sm text-slate-600">
        Öğrenci bulunamadı.{" "}
        <Link href={`/sinavlar/${examId}`} className="underline">Deneme sonuçlarına dön</Link>
      </div>
    );
  }

  // "own": kapsam dışı öğrencinin performansı direkt URL ile de açılamaz.
  if (acc.isOwn && !acc.scopedStudentIds.has(studentId)) return <AccessDenied />;

  if (!exam) return null;

  if (!myResult || !classStats) {
    return (
      <div className="text-sm text-slate-600">
        Bu öğrenci için bu denemede sonuç bulunamadı.{" "}
        <Link href={`/sinavlar/${examId}`} className="underline">Deneme sonuçlarına dön</Link>
      </div>
    );
  }

  const diff = Math.round((myResult.toplam - classStats.avgToplam) * 100) / 100;
  const basarili = diff >= 0;

  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <Link href={`/sinavlar/${examId}`} className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 border border-slate-300 px-3 py-2 hover:bg-slate-50 transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Geri Dön</span>
          </Link>
          <div>
            <h1 className="text-lg font-bold text-slate-900">{exam.name}</h1>
            <p className="text-xs text-slate-500 mt-0.5">{formatDate(exam.date)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="text-right">
            <span className="text-xs text-slate-500">Öğrenci</span>
            <p className="text-sm font-bold text-slate-900">{student.name}</p>
            <p className="text-[10px] text-slate-400 font-mono">{className(student.classId)} · #{student.schoolNo}</p>
          </div>
          <button
            onClick={downloadStudentExamReport}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700 text-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Rapor İndir</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-white border border-slate-200 border-l-[3px] border-l-slate-900 p-4 space-y-1">
          <span className="text-slate-500 font-medium block">Ad Soyad</span>
          <span className="text-base font-bold text-slate-900">{student.name}</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-[3px] border-l-slate-900 p-4 space-y-1">
          <span className="text-slate-500 font-medium block">Sınıf / No</span>
          <span className="text-base font-bold text-slate-900">{className(student.classId)} · #{student.schoolNo}</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-[3px] border-l-slate-900 p-4 space-y-1">
          <span className="text-slate-500 font-medium block">Sınavdaki Sırası</span>
          <span className="text-base font-bold font-mono text-slate-900">{myResult.sira}. sırada</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-[3px] border-l-slate-900 p-4 space-y-1">
          <span className="text-slate-500 font-medium block">Genel Durum</span>
          <span className={`text-base font-bold ${basarili ? "text-emerald-600" : "text-red-600"}`}>
            {basarili ? "Başarılı" : "Geliştirilmeli"}
          </span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 p-4 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">Sınav Sonuçları</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
          <div className="bg-slate-50 border border-slate-200 p-3">
            <span className="text-slate-500 block text-[10px] uppercase tracking-wider">Türkçe</span>
            <span className="text-2xl font-bold font-mono text-slate-900">{myResult.turkce}</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 p-3">
            <span className="text-slate-500 block text-[10px] uppercase tracking-wider">Matematik</span>
            <span className="text-2xl font-bold font-mono text-slate-900">{myResult.matematik}</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 p-3">
            <span className="text-slate-500 block text-[10px] uppercase tracking-wider">Sosyal</span>
            <span className="text-2xl font-bold font-mono text-slate-900">{myResult.sosyal}</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 p-3">
            <span className="text-slate-500 block text-[10px] uppercase tracking-wider">Fen</span>
            <span className="text-2xl font-bold font-mono text-slate-900">{myResult.fen}</span>
          </div>
          <div className="bg-slate-900 border border-slate-900 p-3">
            <span className="text-white block text-[10px] uppercase tracking-wider">Toplam</span>
            <span className="text-2xl font-bold font-mono text-white">{myResult.toplam}</span>
          </div>
        </div>
        <div className="flex justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
          <span>Sınıf Ortalaması: <strong className="text-slate-900">{classStats.avgToplam}</strong></span>
          <span>
            Öğrenci Farkı:{" "}
            <strong className={basarili ? "text-emerald-600" : "text-red-600"}>
              {diff >= 0 ? "+" : ""}
              {diff}
            </strong>
          </span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 p-4 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">Sınav Sonuç Karnesi</h2>
        {karne ? (
          <div className="space-y-2 text-xs">
            {karne.map((k) => {
              const badgeCls =
                k.basari >= 70
                  ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                  : k.basari >= 50
                  ? "bg-amber-50 text-amber-600 border-amber-200"
                  : "bg-red-50 text-red-600 border-red-200";
              const barColor = k.basari >= 70 ? "#10b981" : k.basari >= 50 ? "#f59e0b" : "#ef4444";
              const textColor = k.basari >= 70 ? "text-emerald-600" : k.basari >= 50 ? "text-amber-600" : "text-red-600";
              return (
                <div key={`${k.ders}-${k.konu}`} className="flex items-center justify-between border-b border-slate-100 py-1.5">
                  <div>
                    <span className="font-medium text-slate-900">{k.ders}</span>
                    <span className="text-slate-500 ml-2">{k.konu}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-20 h-1.5 bg-slate-200 border border-slate-300">
                      <div className="h-full transition-[width] duration-300 ease-out" style={{ width: `${k.basari}%`, background: barColor }}></div>
                    </div>
                    <span className={`font-mono font-bold ${textColor}`}>%{k.basari}</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 border uppercase ${badgeCls}`}>{k.durum}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">Bu öğrenci için karne bilgisi bulunamadı.</p>
        )}
      </div>

      <div className="bg-white border border-slate-200 p-4 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">Ders Bazlı Performans</h2>
        <div className="h-56">
          <GroupedBarChart
            labels={["Türkçe", "Matematik", "Sosyal", "Fen"]}
            seriesA={[myResult.turkce, myResult.matematik, myResult.sosyal, myResult.fen]}
            seriesB={[classStats.subjectAvgs.turkce, classStats.subjectAvgs.matematik, classStats.subjectAvgs.sosyal, classStats.subjectAvgs.fen]}
            labelA="Öğrenci Net"
            labelB="Sınıf Ortalaması"
            colorA="#0f172a"
            colorB="#94a3b8"
          />
        </div>
      </div>
    </>
  );
}
