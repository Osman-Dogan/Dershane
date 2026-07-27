"use client";

import { useEffect, useMemo, useState } from "react";
import { MessageSquare, Search } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { formatDate } from "@/lib/data";
import { getCurrentStudent } from "@/lib/student-session";
import { getNotlarForStudent, GORUSME_EVENT, type GorusmeNotu } from "@/lib/gorusme-notlari";
import type { Student } from "@/lib/types";

const perPage = 5;

export default function RehberlikNotlariPage() {
  const [student, setStudent] = useState<Student | null>(null);
  const [notes, setNotes] = useState<GorusmeNotu[]>([]);
  const [filter, setFilter] = useState<"all" | string>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<GorusmeNotu | null>(null);

  useEffect(() => {
    async function load() {
      const s = await getCurrentStudent();
      setStudent(s);
      if (!s) return;
      setNotes(await getNotlarForStudent(s.id));
    }
    load();
    window.addEventListener(GORUSME_EVENT, load);
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    return () => {
      window.removeEventListener(GORUSME_EVENT, load);
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
    };
  }, []);

  const types = useMemo(() => [...new Set(notes.map((n) => n.type))], [notes]);

  const filtered = useMemo(() => {
    let data = [...notes].sort((a, b) => b.date.localeCompare(a.date));
    if (filter !== "all") data = data.filter((n) => n.type === filter);
    const q = query.toLocaleLowerCase("tr").trim();
    if (q) data = data.filter((n) => n.text.toLocaleLowerCase("tr").includes(q) || n.type.toLocaleLowerCase("tr").includes(q));
    return data;
  }, [notes, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const pageData = filtered.slice((page - 1) * perPage, page * perPage);

  if (!student) return null;

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Rehberlik Notları</h1>
          <p className="text-xs text-slate-500 mt-0.5">Hakkında tutulan görüşme notlarını görüntüle.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
        <div className="flex items-center gap-0.5 border border-slate-300 bg-white p-0.5 font-mono flex-wrap">
          <button onClick={() => { setFilter("all"); setPage(1); }} className={filter === "all" ? "px-3 py-1 bg-slate-900 text-white font-bold" : "px-3 py-1 hover:bg-slate-100 text-slate-600"}>Tümü</button>
          {types.map((t) => (
            <button key={t} onClick={() => { setFilter(t); setPage(1); }} className={filter === t ? "px-3 py-1 bg-slate-900 text-white font-bold" : "px-3 py-1 hover:bg-slate-100 text-slate-600"}>{t}</button>
          ))}
        </div>
        <div className="relative w-full sm:w-auto sm:ml-auto">
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Not ara..."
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
                <th className="p-2.5">TÜR</th>
                <th className="p-2.5">NOT</th>
                <th className="p-2.5">REHBER ÖĞRETMEN</th>
                <th className="p-2.5 text-right">İŞLEM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageData.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-slate-500">Hiç not bulunamadı.</td>
                </tr>
              )}
              {pageData.map((n) => (
                <tr key={n.id} className="hover:bg-slate-50">
                  <td className="p-2.5 font-mono text-slate-600">{formatDate(n.date)}</td>
                  <td className="p-2.5"><span className="bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-slate-700 text-[10px]">{n.type}</span></td>
                  <td className="p-2.5 text-slate-600 max-w-[240px] truncate">{n.text}</td>
                  <td className="p-2.5 text-slate-700">{n.createdByName}</td>
                  <td className="p-2.5 text-right">
                    <button onClick={() => setDetail(n)} className="text-slate-600 hover:text-slate-900 font-medium text-[11px]">Detay</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-200 pt-3">
        <div>Toplam <strong className="text-slate-900">{filtered.length}</strong> not</div>
        <div className="flex items-center gap-1 font-mono">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">«</button>
          <span className="px-2 py-1 bg-slate-900 text-white font-bold">{page}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">»</button>
        </div>
      </div>

      <Modal open={detail !== null} onClose={() => setDetail(null)} title={detail?.type ?? "Not Detayı"} icon={MessageSquare} maxWidth="max-w-lg">
        {detail && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-1 bg-slate-50 p-3 border border-slate-200">
              <span className="text-slate-500">Tarih</span>
              <span className="font-medium text-slate-900 font-mono">{formatDate(detail.date)}</span>
              <span className="text-slate-500">Tür</span>
              <span className="font-medium text-slate-900">{detail.type}</span>
              <span className="text-slate-500">Rehber Öğretmen</span>
              <span className="font-medium text-slate-900">{detail.createdByName}</span>
            </div>
            <div className="p-3 bg-white border border-slate-200">
              <span className="text-slate-500 block text-[10px] uppercase tracking-wider">Not</span>
              <p className="text-slate-800 text-sm mt-1 whitespace-pre-wrap">{detail.text}</p>
            </div>
          </div>
        )}
        <div className="pt-2 flex justify-end border-t border-slate-100">
          <button onClick={() => setDetail(null)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium">Kapat</button>
        </div>
      </Modal>
    </>
  );
}
