"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { formatDate } from "@/lib/data";
import { getCurrentStudent } from "@/lib/student-session";
import { getHomeworksForStudent, HOMEWORK_EVENT } from "@/lib/homeworks";
import type { Homework, Student } from "@/lib/types";

const perPage = 5;

function statusOf(hw: Homework, studentId: string): { text: string; cls: string; kind: "bekliyor" | "tamamlandi" | "gecikti" } {
  if (hw.progress[studentId]) return { text: "Tamamlandı", cls: "bg-green-50 text-green-700 border-green-200", kind: "tamamlandi" };
  if (new Date(hw.dueDate) < new Date()) return { text: "Gecikti", cls: "bg-red-50 text-red-700 border-red-200", kind: "gecikti" };
  return { text: "Bekliyor", cls: "bg-blue-50 text-blue-700 border-blue-200", kind: "bekliyor" };
}

export default function OdevlerimPage() {
  const [student, setStudent] = useState<Student | null>(null);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [filter, setFilter] = useState<"all" | "bekliyor" | "tamamlandi" | "gecikti">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    async function load() {
      const s = await getCurrentStudent();
      setStudent(s);
      if (!s) return;
      setHomeworks(await getHomeworksForStudent(s.id));
    }
    load();
    window.addEventListener(HOMEWORK_EVENT, load);
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    return () => {
      window.removeEventListener(HOMEWORK_EVENT, load);
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
    };
  }, []);

  const filtered = useMemo(() => {
    if (!student) return [];
    let data = [...homeworks].sort((a, b) => b.dueDate.localeCompare(a.dueDate));
    if (filter !== "all") data = data.filter((h) => statusOf(h, student.id).kind === filter);
    const q = query.toLocaleLowerCase("tr").trim();
    if (q) data = data.filter((h) => h.title.toLocaleLowerCase("tr").includes(q));
    return data;
  }, [homeworks, filter, query, student]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const pageData = filtered.slice((page - 1) * perPage, page * perPage);

  if (!student) return null;

  const done = homeworks.filter((h) => h.progress[student.id]).length;
  const gecikti = homeworks.filter((h) => statusOf(h, student.id).kind === "gecikti").length;
  const bekliyor = homeworks.length - done - gecikti;

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Ödevlerim</h1>
          <p className="text-xs text-slate-500 mt-0.5">Sana atanmış tüm ödevler.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 text-xs">
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Toplam Ödev</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{homeworks.length}</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Tamamlanan</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600">{done}</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Bekleyen</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600">{bekliyor}</span>
        </div>
        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Geciken</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-red-600">{gecikti}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
        <div className="flex items-center gap-0.5 border border-slate-300 bg-white p-0.5 font-mono flex-wrap">
          {([
            { value: "all", label: "Tümü" },
            { value: "bekliyor", label: "Bekleyen" },
            { value: "tamamlandi", label: "Tamamlanan" },
            { value: "gecikti", label: "Geciken" },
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
            placeholder="Ödev ara..."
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
                <th className="p-2.5">ÖDEV BAŞLIĞI</th>
                <th className="p-2.5">DERS</th>
                <th className="p-2.5">TESLİM</th>
                <th className="p-2.5">DURUM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageData.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-4 text-center text-slate-500">Hiç ödev bulunamadı.</td>
                </tr>
              )}
              {pageData.map((hw) => {
                const status = statusOf(hw, student.id);
                return (
                  <tr key={hw.id} className="hover:bg-slate-50">
                    <td className="p-2.5 font-medium text-slate-900">{hw.title}</td>
                    <td className="p-2.5 text-slate-600">{hw.lesson}</td>
                    <td className="p-2.5 font-mono text-slate-500">{formatDate(hw.dueDate)}</td>
                    <td className="p-2.5"><span className={`px-2 py-0.5 text-[10px] font-mono font-bold border ${status.cls}`}>{status.text}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-200 pt-3">
        <div>Toplam <strong className="text-slate-900">{filtered.length}</strong> ödev</div>
        <div className="flex items-center gap-1 font-mono">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">«</button>
          <span className="px-2 py-1 bg-slate-900 text-white font-bold">{page}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">»</button>
        </div>
      </div>
    </>
  );
}
