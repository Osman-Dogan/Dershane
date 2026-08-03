"use client";

import { useEffect, useState } from "react";
import { FileDown, Target } from "lucide-react";
import { getCurrentStudent } from "@/lib/student-session";
import { className as classLabelFor } from "@/lib/data";
import {
  ALAN_SABLONLARI,
  CALISMA_PROGRAMI_EVENT,
  DAYS,
  getLatestProgramForStudent,
  type CalismaProgrami,
} from "@/lib/calisma-programi";
import type { Student } from "@/lib/types";

function formatWeekLabel(weekStart: string): string {
  const [y, m, d] = weekStart.split("-").map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const fmt = (dt: Date) => `${String(dt.getDate()).padStart(2, "0")}.${String(dt.getMonth() + 1).padStart(2, "0")}`;
  return `${fmt(start)} - ${fmt(end)}`;
}

export default function CalismaProgramimPage() {
  const [student, setStudent] = useState<Student | null>(null);
  const [program, setProgram] = useState<CalismaProgrami | null>(null);

  useEffect(() => {
    async function load() {
      const s = await getCurrentStudent();
      setStudent(s);
      if (!s) return;
      setProgram(await getLatestProgramForStudent(s.id));
    }
    load();
    window.addEventListener(CALISMA_PROGRAMI_EVENT, load);
    return () => window.removeEventListener(CALISMA_PROGRAMI_EVENT, load);
  }, []);

  if (!student) return null;

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Çalışma Programım</h1>
          <p className="text-xs text-slate-500 mt-0.5">Rehber öğretmeninin hazırladığı haftalık çalışma programı (salt-okunur).</p>
        </div>
        {program && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-900 text-xs">{program.name}</span>
            <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 text-slate-600 font-mono text-[10px]">{formatWeekLabel(program.weekStart)}</span>
            {student.alan && (
              <button
                onClick={async () => {
                  const { downloadCalismaProgramiPdf } = await import("@/lib/calisma-programi-pdf");
                  downloadCalismaProgramiPdf({
                    studentName: student.name,
                    classLabel: classLabelFor(student.classId),
                    alan: student.alan!,
                    weekStart: program.weekStart,
                    cells: program.cells,
                    programName: program.name,
                  });
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-red-600 text-white text-[10px] font-medium hover:bg-red-700"
              >
                <FileDown className="w-3 h-3" />PDF İndir
              </button>
            )}
          </div>
        )}
      </div>

      {!student.alan ? (
        <p className="text-xs text-slate-400 text-center py-10 bg-white border border-slate-200">
          Alanın (Sayısal/Eşit Ağırlık/Sözel) henüz belirlenmediği için program görüntülenemiyor. Rehber öğretmeninle iletişime geç.
        </p>
      ) : !program ? (
        <p className="text-xs text-slate-400 text-center py-10 bg-white border border-slate-200">
          Henüz senin için bir çalışma programı oluşturulmadı.
        </p>
      ) : (
        <div className="bg-white border border-slate-200 p-3 sm:p-4 overflow-x-auto">
          <table className="w-full border-collapse text-[11px]" style={{ tableLayout: "fixed" }}>
            <thead>
              <tr>
                <th className="border border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase text-[10px] p-1.5" style={{ width: 84 }}>GÜN</th>
                {ALAN_SABLONLARI[student.alan].map((ders) => (
                  <th key={ders} className="border border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase text-[10px] p-1.5">{ders}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((day) => (
                <tr key={day}>
                  <td className="border border-slate-200 bg-slate-50 text-slate-900 font-bold text-center align-middle text-[11px] p-1.5">{day}</td>
                  {ALAN_SABLONLARI[student.alan!].map((ders) => {
                    const value = program.cells[`${day}_${ders}`];
                    return (
                      <td key={ders} className="border border-slate-200 align-top p-1.5 h-14 text-[10.5px] leading-tight text-slate-700">
                        {value || <span className="text-slate-300">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="text-[10px] text-slate-400 border-t border-slate-200 pt-3 flex items-center gap-1.5">
        <Target className="w-3 h-3" />
        Bu program yalnızca rehber öğretmenin/yöneticinin panelinden düzenlenebilir.
      </div>
    </>
  );
}
