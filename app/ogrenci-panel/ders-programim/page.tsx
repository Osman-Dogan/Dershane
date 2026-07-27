"use client";

import { useEffect, useState } from "react";
import { Calendar } from "lucide-react";
import { getCurrentStudent } from "@/lib/student-session";
import { DAYS, DERS_PROGRAMI_EVENT, getDersProgramiForClass, type DersSlot } from "@/lib/ders-programi";
import { getLessonHours, LESSON_HOURS_EVENT, type LessonHour } from "@/lib/lesson-hours";
import { getTeachers, TEACHERS_EVENT, type Teacher } from "@/lib/teachers";
import type { Student } from "@/lib/types";

const GUN_KISA: Record<string, string> = {
  Pazartesi: "Pzt",
  Salı: "Sal",
  Çarşamba: "Çar",
  Perşembe: "Per",
  Cuma: "Cum",
  Cumartesi: "Cts",
};

export default function DersProgramimPage() {
  const [student, setStudent] = useState<Student | null>(null);
  const [slots, setSlots] = useState<DersSlot[]>([]);
  const [periods, setPeriods] = useState<LessonHour[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  useEffect(() => {
    async function load() {
      const s = await getCurrentStudent();
      setStudent(s);
      if (!s) return;
      const [slotsData, periodsData, teachersData] = await Promise.all([
        getDersProgramiForClass(s.classId),
        getLessonHours(),
        getTeachers(),
      ]);
      setSlots(slotsData);
      setPeriods(periodsData);
      setTeachers(teachersData);
    }
    load();
    window.addEventListener(DERS_PROGRAMI_EVENT, load);
    window.addEventListener(LESSON_HOURS_EVENT, load);
    window.addEventListener(TEACHERS_EVENT, load);
    return () => {
      window.removeEventListener(DERS_PROGRAMI_EVENT, load);
      window.removeEventListener(LESSON_HOURS_EVENT, load);
      window.removeEventListener(TEACHERS_EVENT, load);
    };
  }, []);

  if (!student) return null;

  const totalLessons = slots.length;
  const distinctLessons = new Set(slots.map((s) => s.name)).size;
  const distinctTeachers = new Set(slots.map((s) => s.teacherId).filter(Boolean)).size;
  const busiestDay = DAYS.map((d) => ({ day: d, count: slots.filter((s) => s.day === d).length }))
    .sort((a, b) => b.count - a.count)[0];

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Ders Programım</h1>
          <p className="text-xs text-slate-500 mt-0.5">Haftalık ders programın (salt-okunur).</p>
        </div>
      </div>

      <div className="lg:hidden space-y-3">
        {DAYS.map((day) => {
          const daySlots = periods
            .map((p) => ({ p, slot: slots.find((s) => s.day === day && s.period === p.id) }))
            .filter((row) => row.slot);
          return (
            <div key={day} className="bg-white border border-slate-200">
              <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex justify-between items-center">
                <span className="font-bold text-slate-900 text-sm">{day}</span>
                <span className="text-[10px] text-slate-400 font-mono">{daySlots.length} ders</span>
              </div>
              {daySlots.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-3">Bugün ders yok.</p>
              ) : (
                daySlots.map(({ p, slot }) => {
                  const teacher = slot?.teacherId ? teachers.find((t) => t.id === slot.teacherId) : undefined;
                  return (
                    <div key={p.id} className="flex items-center gap-3 px-3 py-2 border-b border-slate-100 last:border-0 text-xs">
                      <span className="font-mono font-bold text-slate-900 w-12 shrink-0">{p.start}</span>
                      <div>
                        <div className="font-medium text-slate-900">{slot?.name}</div>
                        <div className="text-[10px] text-slate-400">{teacher?.name ?? ""}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          );
        })}
      </div>

      <div className="hidden lg:block bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              <th className="min-w-[90px] bg-slate-50 font-mono uppercase text-[11px] text-slate-500 border-b border-slate-200 p-2">Ders Saati</th>
              {DAYS.map((d) => (
                <th key={d} className="bg-slate-50 font-mono uppercase text-[11px] text-slate-500 border-b border-slate-200 p-2 text-center">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periods.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/50">
                <td className="p-2 text-center border-b border-slate-100">
                  <div className="font-mono text-slate-600 text-xs">{p.label}</div>
                  <div className="text-[9px] text-slate-400">{p.start}-{p.end}</div>
                </td>
                {DAYS.map((day) => {
                  const slot = slots.find((s) => s.day === day && s.period === p.id);
                  const teacher = slot?.teacherId ? teachers.find((t) => t.id === slot.teacherId) : undefined;
                  return (
                    <td key={day} className="p-2 text-center border-b border-slate-100 align-middle">
                      {slot ? (
                        <>
                          <div className="font-medium text-slate-900 text-xs">{slot.name}</div>
                          <div className="text-[10px] text-slate-500">{teacher?.name ?? ""}</div>
                        </>
                      ) : (
                        <span className="text-slate-300 text-xs">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 text-xs">
        <div className="bg-white border border-slate-200 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Toplam Ders</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{totalLessons}</span>
          <span className="text-[10px] text-slate-400 block">haftalık</span>
        </div>
        <div className="bg-white border border-slate-200 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Farklı Ders</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{distinctLessons}</span>
          <span className="text-[10px] text-slate-400 block">branş</span>
        </div>
        <div className="bg-white border border-slate-200 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">Öğretmen</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900">{distinctTeachers}</span>
          <span className="text-[10px] text-slate-400 block">kişi</span>
        </div>
        <div className="bg-white border border-slate-200 p-3 sm:p-4">
          <span className="text-slate-500 block text-[10px] sm:text-xs">En Yoğun Gün</span>
          <span className="text-base sm:text-xl font-bold font-mono text-slate-900">{busiestDay && busiestDay.count > 0 ? GUN_KISA[busiestDay.day] : "-"}</span>
          <span className="text-[10px] text-slate-400 block">{busiestDay?.count ?? 0} ders</span>
        </div>
      </div>
      <div className="text-[10px] text-slate-400 border-t border-slate-200 pt-3 flex items-center gap-1.5">
        <Calendar className="w-3 h-3" />
        Bu program yalnızca yönetici tarafından düzenlenebilir.
      </div>
    </>
  );
}
