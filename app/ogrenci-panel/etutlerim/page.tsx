"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { formatDate } from "@/lib/data";
import { getCurrentStudent } from "@/lib/student-session";
import { ETUT_EVENT, getEtutlerForStudent, type Etut, type EtutStatus } from "@/lib/etut";
import { getAttendanceForStudent, ETUT_ATTENDANCE_EVENT } from "@/lib/etut-attendance";
import { getTeachers, TEACHERS_EVENT, type Teacher } from "@/lib/teachers";
import type { Student } from "@/lib/types";

const STATUS_LABEL: Record<EtutStatus, string> = {
  planlandi: "Planlandı",
  yapildi: "Yapıldı",
  iptal: "İptal",
  ertelendi: "Ertelendi",
};
const STATUS_CLASS: Record<EtutStatus, string> = {
  planlandi: "bg-blue-50 text-blue-700 border-blue-200",
  yapildi: "bg-green-50 text-green-700 border-green-200",
  iptal: "bg-red-50 text-red-700 border-red-200",
  ertelendi: "bg-amber-50 text-amber-700 border-amber-200",
};

const perPage = 5;

export default function EtutlerimPage() {
  const [student, setStudent] = useState<Student | null>(null);
  const [etutler, setEtutler] = useState<Etut[]>([]);
  const [attendance, setAttendance] = useState<Map<string, boolean>>(new Map());
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [filter, setFilter] = useState<"all" | EtutStatus>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    async function load() {
      const s = await getCurrentStudent();
      setStudent(s);
      if (!s) return;
      const [et, tc, att] = await Promise.all([getEtutlerForStudent(s.id, s.classId), getTeachers(), getAttendanceForStudent(s.id)]);
      setEtutler(et);
      setTeachers(tc);
      setAttendance(att);
    }
    load();
    window.addEventListener(ETUT_EVENT, load);
    window.addEventListener(ETUT_ATTENDANCE_EVENT, load);
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    window.addEventListener(TEACHERS_EVENT, load);
    return () => {
      window.removeEventListener(ETUT_EVENT, load);
      window.removeEventListener(ETUT_ATTENDANCE_EVENT, load);
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
      window.removeEventListener(TEACHERS_EVENT, load);
    };
  }, []);

  const filtered = useMemo(() => {
    let data = [...etutler].sort((a, b) => b.date.localeCompare(a.date));
    if (filter !== "all") data = data.filter((e) => e.status === filter);
    const q = query.toLocaleLowerCase("tr").trim();
    if (q) data = data.filter((e) => e.lesson.toLocaleLowerCase("tr").includes(q) || e.topic.toLocaleLowerCase("tr").includes(q));
    return data;
  }, [etutler, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const pageData = filtered.slice((page - 1) * perPage, page * perPage);

  if (!student) return null;

  const planlandi = etutler.filter((e) => e.status === "planlandi").length;
  const yapildi = etutler.filter((e) => e.status === "yapildi").length;

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Etütlerim</h1>
          <p className="text-xs text-slate-500 mt-0.5">Sınıfına ve sana tanımlanmış tüm etütler.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4 text-xs">
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Toplam Etüt</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{etutler.length}</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Planlanan</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600">{planlandi}</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Yapılan</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600">{yapildi}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
        <div className="flex items-center gap-0.5 border border-slate-300 bg-white p-0.5 font-mono flex-wrap">
          {([
            { value: "all", label: "Tümü" },
            { value: "planlandi", label: "Planlandı" },
            { value: "yapildi", label: "Yapıldı" },
            { value: "iptal", label: "İptal" },
            { value: "ertelendi", label: "Ertelendi" },
          ] as const).map((f) => (
            <button
              key={f.value}
              onClick={() => { setFilter(f.value); setPage(1); }}
              className={filter === f.value ? "px-3 py-1 bg-slate-900 text-white font-bold" : "px-3 py-1 hover:bg-slate-100 text-slate-600"}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-auto sm:ml-auto">
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Etüt ara..."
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
                <th className="p-2.5">TARİH</th>
                <th className="p-2.5">SAAT</th>
                <th className="p-2.5">DERS</th>
                <th className="p-2.5">KONU</th>
                <th className="p-2.5">ÖĞRETMEN</th>
                <th className="p-2.5">YOKLAMA</th>
                <th className="p-2.5 text-right">DURUM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageData.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-500">Hiç etüt bulunamadı.</td>
                </tr>
              )}
              {pageData.map((e) => {
                const teacher = teachers.find((t) => t.id === e.teacherId);
                return (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="p-2.5 font-mono text-slate-600">{formatDate(e.date)}</td>
                    <td className="p-2.5 font-mono text-slate-600">{e.start} - {e.end}</td>
                    <td className="p-2.5 font-medium text-slate-900">{e.lesson}</td>
                    <td className="p-2.5 text-slate-600">{e.topic}</td>
                    <td className="p-2.5 text-slate-600">{teacher?.name ?? "-"}</td>
                    <td className="p-2.5">
                      {attendance.has(e.id) ? (
                        <span className={`px-2 py-0.5 text-[10px] font-mono font-bold border ${attendance.get(e.id) ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                          {attendance.get(e.id) ? "Geldi" : "Gelmedi"}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="p-2.5 text-right"><span className={`px-2 py-0.5 text-[10px] font-mono font-bold border ${STATUS_CLASS[e.status]}`}>{STATUS_LABEL[e.status]}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-200 pt-3">
        <div>Toplam <strong className="text-slate-900">{filtered.length}</strong> etüt</div>
        <div className="flex items-center gap-1 font-mono">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">«</button>
          <span className="px-2 py-1 bg-slate-900 text-white font-bold">{page}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">»</button>
        </div>
      </div>
    </>
  );
}
