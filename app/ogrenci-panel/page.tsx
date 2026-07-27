"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Calendar,
  CalendarClock,
  CheckSquare,
  Clock,
  FileText,
  LineChart as LineChartIcon,
  MessageSquare,
} from "lucide-react";
import { LineChart } from "@/components/ui/Charts";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { formatDate, getAllExams, getResultsForStudent, totalNet } from "@/lib/data";
import { getCurrentStudent } from "@/lib/student-session";
import { getDersProgramiForClass, DAYS, DERS_PROGRAMI_EVENT, type DersSlot } from "@/lib/ders-programi";
import { getLessonHours, LESSON_HOURS_EVENT, type LessonHour } from "@/lib/lesson-hours";
import { getEtutlerForStudent, ETUT_EVENT, type Etut } from "@/lib/etut";
import { getHomeworksForStudent, HOMEWORK_EVENT } from "@/lib/homeworks";
import { getNotlarForStudent, GORUSME_EVENT, type GorusmeNotu } from "@/lib/gorusme-notlari";
import type { Exam, ExamResult, Homework, Student } from "@/lib/types";

function bugunISO(): string {
  return new Date().toISOString().split("T")[0];
}

function gunAdiForDate(dateStr: string): string | null {
  const d = new Date(`${dateStr}T00:00:00`);
  const idx = d.getDay() - 1;
  if (idx < 0 || idx >= DAYS.length) return null;
  return DAYS[idx];
}

export default function OgrenciPanelDashboard() {
  const [student, setStudent] = useState<Student | null>(null);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [etutler, setEtutler] = useState<Etut[]>([]);
  const [notes, setNotes] = useState<GorusmeNotu[]>([]);
  const [slots, setSlots] = useState<DersSlot[]>([]);
  const [periods, setPeriods] = useState<LessonHour[]>([]);
  const [chartType, setChartType] = useState<"TYT" | "AYT">("TYT");

  useEffect(() => {
    async function load() {
      const s = await getCurrentStudent();
      setStudent(s);
      if (!s) return;
      const [r, allExams, hw, et, nt, ds, lh] = await Promise.all([
        getResultsForStudent(s.id),
        getAllExams(),
        getHomeworksForStudent(s.id),
        getEtutlerForStudent(s.id, s.classId),
        getNotlarForStudent(s.id),
        getDersProgramiForClass(s.classId),
        getLessonHours(),
      ]);
      setResults(r);
      setExams(allExams);
      setHomeworks(hw);
      setEtutler(et);
      setNotes(nt);
      setSlots(ds);
      setPeriods(lh);
    }
    load();
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    window.addEventListener(HOMEWORK_EVENT, load);
    window.addEventListener(ETUT_EVENT, load);
    window.addEventListener(GORUSME_EVENT, load);
    window.addEventListener(DERS_PROGRAMI_EVENT, load);
    window.addEventListener(LESSON_HOURS_EVENT, load);
    return () => {
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
      window.removeEventListener(HOMEWORK_EVENT, load);
      window.removeEventListener(ETUT_EVENT, load);
      window.removeEventListener(GORUSME_EVENT, load);
      window.removeEventListener(DERS_PROGRAMI_EVENT, load);
      window.removeEventListener(LESSON_HOURS_EVENT, load);
    };
  }, []);

  const examRows = useMemo(
    () =>
      results
        .map((r) => {
          const exam = exams.find((e) => e.id === r.examId);
          return exam ? { exam, result: r, total: totalNet(r) } : null;
        })
        .filter((r): r is NonNullable<typeof r> => r !== null),
    [results, exams]
  );

  function statsFor(type: "TYT" | "AYT") {
    const rows = examRows.filter((r) => r.exam.type === type).sort((a, b) => a.exam.date.localeCompare(b.exam.date));
    if (rows.length === 0) return { avg: null as number | null, trend: null as number | null };
    const avg = Math.round((rows.reduce((s, r) => s + r.total, 0) / rows.length) * 10) / 10;
    const trend = rows.length >= 2 ? Math.round((rows[rows.length - 1].total - rows[rows.length - 2].total) * 10) / 10 : null;
    return { avg, trend };
  }
  const tytStats = statsFor("TYT");
  const aytStats = statsFor("AYT");

  const chartRows = useMemo(
    () => examRows.filter((r) => r.exam.type === chartType).sort((a, b) => a.exam.date.localeCompare(b.exam.date)),
    [examRows, chartType]
  );

  const homeworkDone = homeworks.filter((h) => student && h.progress[student.id]).length;
  const homeworkPct = homeworks.length > 0 ? Math.round((homeworkDone / homeworks.length) * 100) : null;

  const nextEtut = useMemo(() => {
    const now = new Date();
    return etutler
      .filter((e) => e.status === "planlandi" && new Date(`${e.date}T${e.start}`) >= now)
      .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))[0];
  }, [etutler]);

  const upcomingExams = useMemo(() => {
    if (!student) return [];
    const today = bugunISO();
    return exams
      .filter((e) => e.classIds.includes(student.classId) && e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);
  }, [exams, student]);

  const activity = useMemo(() => {
    const items: { key: string; icon: typeof CheckSquare; iconCls: string; bg: string; title: string; sub: string; date: string }[] = [];
    const doneHw = homeworks
      .filter((h) => student && h.progress[student.id])
      .sort((a, b) => b.dueDate.localeCompare(a.dueDate))[0];
    if (doneHw) {
      items.push({
        key: "hw",
        icon: CheckSquare,
        iconCls: "text-emerald-600",
        bg: "bg-slate-50",
        title: doneHw.title,
        sub: `${doneHw.lesson} · Tamamlandı`,
        date: doneHw.dueDate,
      });
    }
    if (nextEtut) {
      items.push({
        key: "etut",
        icon: CalendarClock,
        iconCls: "text-blue-600",
        bg: "bg-blue-50/30",
        title: `${nextEtut.lesson} Etüdü`,
        sub: `${formatDate(nextEtut.date)} ${nextEtut.start}`,
        date: nextEtut.date,
      });
    }
    const lastExam = [...examRows].sort((a, b) => b.exam.date.localeCompare(a.exam.date))[0];
    if (lastExam) {
      items.push({
        key: "exam",
        icon: FileText,
        iconCls: "text-slate-700",
        bg: "bg-slate-50",
        title: lastExam.exam.name,
        sub: `${lastExam.total.toFixed(1)} Net`,
        date: lastExam.exam.date,
      });
    }
    const lastNote = [...notes].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (lastNote) {
      items.push({
        key: "note",
        icon: MessageSquare,
        iconCls: "text-amber-600",
        bg: "bg-slate-50",
        title: lastNote.type,
        sub: lastNote.createdByName,
        date: lastNote.date,
      });
    }
    return items.sort((a, b) => b.date.localeCompare(a.date));
  }, [homeworks, student, nextEtut, examRows, notes]);

  const todayDayName = gunAdiForDate(bugunISO());

  if (!student) return null;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Genel Bakış</h1>
          <p className="text-xs text-slate-500 mt-0.5">Hoş geldin, {student.name.split(" ")[0]}!</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 text-xs">
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4 space-y-1">
          <span className="text-slate-500 font-medium block text-[10px] sm:text-xs">TYT Net Ort.</span>
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{tytStats.avg ?? "-"}</span>
            {tytStats.trend !== null && (
              <span className={`font-mono text-[10px] font-semibold ${tytStats.trend >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                {tytStats.trend >= 0 ? "▲" : "▼"} {tytStats.trend >= 0 ? "+" : ""}{tytStats.trend}
              </span>
            )}
          </div>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4 space-y-1">
          <span className="text-slate-500 font-medium block text-[10px] sm:text-xs">AYT Net Ort.</span>
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{aytStats.avg ?? "-"}</span>
            {aytStats.trend !== null && (
              <span className={`font-mono text-[10px] font-semibold ${aytStats.trend >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                {aytStats.trend >= 0 ? "▲" : "▼"} {aytStats.trend >= 0 ? "+" : ""}{aytStats.trend}
              </span>
            )}
          </div>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4 space-y-1">
          <span className="text-slate-500 font-medium block text-[10px] sm:text-xs">Ödev Tamamlama</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{homeworkPct !== null ? `%${homeworkPct}` : "-"}</span>
            <span className="text-slate-500 font-mono text-[10px]">{homeworks.length > 0 ? `${homeworkDone}/${homeworks.length}` : ""}</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4 space-y-1">
          <span className="text-slate-500 font-medium block text-[10px] sm:text-xs">Yaklaşan Etüt</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-base sm:text-xl font-bold font-mono text-slate-900">{nextEtut ? nextEtut.start : "-"}</span>
            <span className="text-slate-400 font-mono text-[9px]">{nextEtut?.lesson ?? ""}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <LineChartIcon className="w-4 h-4 text-slate-700" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Net Gelişim Grafiği</h2>
            </div>
            <div className="flex bg-slate-100 p-0.5 border border-slate-200 text-[10px] font-mono">
              <button onClick={() => setChartType("TYT")} className={chartType === "TYT" ? "px-2.5 py-1 bg-slate-900 text-white font-bold" : "px-2.5 py-1 text-slate-600 hover:text-slate-900"}>TYT</button>
              <button onClick={() => setChartType("AYT")} className={chartType === "AYT" ? "px-2.5 py-1 bg-slate-900 text-white font-bold" : "px-2.5 py-1 text-slate-600 hover:text-slate-900"}>AYT</button>
            </div>
          </div>
          <div className="h-48 sm:h-56">
            {chartRows.length > 0 ? (
              <LineChart labels={chartRows.map((r) => r.exam.name)} values={chartRows.map((r) => r.total)} color={chartType === "TYT" ? "#0f172a" : "#64748b"} />
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Bu türde henüz sınav sonucu yok.</div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 p-3 sm:p-4 space-y-3">
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-slate-700" />
              Son Aktiviteler
            </h2>
          </div>
          <div className="space-y-2 text-xs">
            {activity.length === 0 && <p className="text-slate-400 italic text-center py-3">Henüz aktivite yok.</p>}
            {activity.map((a) => (
              <div key={a.key} className={`flex items-start gap-2 p-2 border border-slate-200 ${a.bg}`}>
                <a.icon className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${a.iconCls}`} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-900 text-xs truncate">{a.title}</div>
                  <div className="text-[10px] text-slate-500">{a.sub}</div>
                </div>
                <span className="text-[9px] text-slate-400 font-mono flex-shrink-0">{formatDate(a.date)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-700" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Bugünkü Ders Programım</h2>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">{todayDayName ?? "Bugün ders yok"}</span>
          </div>
          {todayDayName ? (
            <div className="divide-y divide-slate-100">
              {periods.map((p) => {
                const slot = slots.find((s) => s.day === todayDayName && s.period === p.id);
                return (
                  <div key={p.id} className="flex items-center justify-between py-1.5 text-xs">
                    <span className="font-mono text-slate-500 text-[10px] w-20 shrink-0">{p.start}-{p.end}</span>
                    {slot ? (
                      <span className="font-medium text-slate-900">{slot.name}</span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic py-4 text-center">Bugün (hafta sonu) ders programında yer almıyor.</p>
          )}
          <Link href="/ogrenci-panel/ders-programim" className="block text-center text-[10px] text-slate-600 hover:text-slate-900 underline pt-1">
            Tüm Haftayı Gör
          </Link>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 p-3 sm:p-4 space-y-3">
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-700" />
              Yaklaşan Sınavlar
            </h2>
          </div>
          <div className="space-y-1.5 text-xs">
            {upcomingExams.length === 0 && <p className="text-slate-400 italic text-center py-3">Yaklaşan sınav yok.</p>}
            {upcomingExams.map((e) => (
              <div key={e.id} className="p-2 border border-slate-200 bg-slate-50">
                <div className="flex justify-between items-center">
                  <span className="font-medium text-slate-900">{e.name}</span>
                  <span className="font-mono text-slate-500 text-[10px]">{formatDate(e.date)}</span>
                </div>
                <div className="text-[10px] text-slate-500">{e.type}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
