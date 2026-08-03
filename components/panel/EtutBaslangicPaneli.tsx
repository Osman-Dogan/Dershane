"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarClock, Save } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Toast from "@/components/ui/Toast";
import { getSession } from "@/lib/session";
import { getStudents, formatDate, ROSTER_EVENT } from "@/lib/data";
import type { Student } from "@/lib/types";
import { getEtutler, updateEtutStatus, ETUT_EVENT, type Etut } from "@/lib/etut";
import { getAttendanceForEtutler, saveAttendance, ETUT_ATTENDANCE_EVENT } from "@/lib/etut-attendance";

function bugunTarihi(): string {
  return new Date().toISOString().split("T")[0];
}
function suAnkiSaat(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

// Ders popup'ındaki "bugün kapat" mantığının aynısı (bkz. lib/ders-eslesme.ts)
// ama etüt kimliğine bağlı — bir etüt tekil bir olay olduğu için gün bazlı
// sıfırlamaya gerek yok, bir kez kapatılırsa otomatik popup bir daha açılmaz.
// (Aşağıdaki kalıcı liste bölümü ise kapatmadan bağımsız hep görünür.)
function isDismissed(kind: "attendance" | "status", etutId: string): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(`dershane-etut-popup-dismissed-${kind}-${etutId}`) === "1";
}
function dismiss(kind: "attendance" | "status", etutId: string) {
  window.localStorage.setItem(`dershane-etut-popup-dismissed-${kind}-${etutId}`, "1");
}

export default function EtutBaslangicPaneli() {
  const session = getSession();
  const teacherId =
    session && session.role !== "admin" && session.role !== "ogrenci" ? session.userId ?? null : null;

  const [etutler, setEtutler] = useState<Etut[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Map<string, Map<string, boolean>>>(new Map());
  const [attendancePopup, setAttendancePopup] = useState<Etut | null>(null);
  const [statusPopup, setStatusPopup] = useState<Etut | null>(null);
  const [absentIds, setAbsentIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState("");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }, []);

  const refresh = useCallback(async () => {
    if (teacherId === null) return;
    const [all, allStudents] = await Promise.all([getEtutler(), getStudents()]);
    const mine = all.filter((e) => e.teacherId === teacherId);
    setEtutler(mine);
    setStudents(allStudents);
    setAttendanceMap(await getAttendanceForEtutler(mine.map((e) => e.id)));
  }, [teacherId]);

  useEffect(() => {
    if (teacherId === null) return;
    refresh();
    window.addEventListener(ETUT_EVENT, refresh);
    window.addEventListener(ETUT_ATTENDANCE_EVENT, refresh);
    window.addEventListener(ROSTER_EVENT, refresh);
    const interval = setInterval(refresh, 60000);
    return () => {
      window.removeEventListener(ETUT_EVENT, refresh);
      window.removeEventListener(ETUT_ATTENDANCE_EVENT, refresh);
      window.removeEventListener(ROSTER_EVENT, refresh);
      clearInterval(interval);
    };
  }, [teacherId, refresh]);

  function targetStudents(etut: Etut): Student[] {
    if (etut.assignType === "students") {
      return students.filter((s) => etut.studentIds.includes(s.id));
    }
    return students.filter((s) => etut.classIds.includes(s.classId));
  }

  // Şu an aktif (start<=saat<=end), bugüne ait, yoklaması hiç girilmemiş etütler.
  const activeNeedsAttendance = useMemo(() => {
    const today = bugunTarihi();
    const saat = suAnkiSaat();
    return etutler.filter(
      (e) =>
        e.date === today &&
        saat >= e.start &&
        saat <= e.end &&
        e.status !== "iptal" &&
        !attendanceMap.get(e.id)?.size
    );
  }, [etutler, attendanceMap]);

  // Bitiş saati geçmiş ama durumu hâlâ "planlandi" olan etütler — öğretmenin
  // "tamamlandı mı" diye işaretlemesi gerekiyor. Popup kapatılıp
  // işaretlenmese bile bu liste (aşağıdaki JSX'te) her zaman görünür kalır.
  const needsStatusDecision = useMemo(() => {
    const today = bugunTarihi();
    const saat = suAnkiSaat();
    return etutler.filter((e) => {
      if (e.status !== "planlandi") return false;
      if (e.date < today) return true;
      if (e.date === today) return saat > e.end;
      return false;
    });
  }, [etutler]);

  function openAttendancePopup(etut: Etut) {
    setAttendancePopup(etut);
    setAbsentIds(new Set());
  }

  // Otomatik: aktif+yoklamasız ilk etüt için popup aç (daha önce kapatılmadıysa).
  useEffect(() => {
    if (attendancePopup || statusPopup) return;
    const first = activeNeedsAttendance.find((e) => !isDismissed("attendance", e.id));
    if (first) openAttendancePopup(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNeedsAttendance]);

  // Otomatik: durum bekleyen ilk etüt için popup aç (yoklama popup'ı önceliklidir).
  useEffect(() => {
    if (attendancePopup || statusPopup) return;
    const first = needsStatusDecision.find((e) => !isDismissed("status", e.id));
    if (first) setStatusPopup(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsStatusDecision, attendancePopup]);

  function closeAttendancePopup() {
    if (attendancePopup) dismiss("attendance", attendancePopup.id);
    setAttendancePopup(null);
  }

  function closeStatusPopup() {
    if (statusPopup) dismiss("status", statusPopup.id);
    setStatusPopup(null);
  }

  function toggleAbsent(studentId: string) {
    setAbsentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  async function kaydetYoklama() {
    if (!attendancePopup) return;
    const targets = targetStudents(attendancePopup);
    await saveAttendance(
      attendancePopup.id,
      targets.map((s) => ({ studentId: s.id, attended: !absentIds.has(s.id) }))
    );
    showToast(absentIds.size > 0 ? `Yoklama kaydedildi — ${absentIds.size} öğrenci gelmedi.` : "Yoklama kaydedildi — tüm öğrenciler geldi.");
    setAttendancePopup(null);
  }

  async function markStatus(etut: Etut, status: "yapildi" | "iptal" | "ertelendi") {
    await updateEtutStatus(etut.id, status);
    if (statusPopup?.id === etut.id) setStatusPopup(null);
    showToast("Etüt durumu güncellendi ✓");
  }

  if (teacherId === null) return null;
  if (activeNeedsAttendance.length === 0 && needsStatusDecision.length === 0) return null;

  const attendanceTargets = attendancePopup ? targetStudents(attendancePopup) : [];

  return (
    <>
      <div className="bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <CalendarClock className="w-[18px] h-[18px] text-teal" />
          <h2 className="text-sm font-semibold text-primary">Etüt Takibi</h2>
        </div>

        {activeNeedsAttendance.length > 0 && (
          <div className="space-y-1.5 text-xs">
            <p className="text-secondary">
              Şu an devam eden, yoklaması girilmemiş <strong className="text-primary">{activeNeedsAttendance.length}</strong> etüt:
            </p>
            {activeNeedsAttendance.map((e) => (
              <button
                key={e.id}
                onClick={() => openAttendancePopup(e)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 bg-amber-50 border border-amber-200 hover:bg-amber-100 text-left transition-colors rounded-xl"
              >
                <span className="font-medium text-primary">{e.lesson} {e.topic ? `— ${e.topic}` : ""}</span>
                <span className="text-secondary">{e.start}-{e.end}</span>
              </button>
            ))}
          </div>
        )}

        {needsStatusDecision.length > 0 && (
          <div className="space-y-1.5 text-xs">
            <p className="text-secondary">
              Tamamlanma durumu işaretlenmemiş <strong className="text-primary">{needsStatusDecision.length}</strong> etüt:
            </p>
            {needsStatusDecision.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-xl">
                <span className="font-medium text-primary truncate">
                  {e.lesson} {e.topic ? `— ${e.topic}` : ""} <span className="text-stone">({formatDate(e.date)})</span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => markStatus(e, "yapildi")} className="px-2.5 py-1 bg-olive text-white hover:bg-opacity-90 font-medium rounded-full">Yapıldı</button>
                  <button onClick={() => markStatus(e, "ertelendi")} className="px-2.5 py-1 border border-border text-secondary hover:bg-background font-medium rounded-full">Ertelendi</button>
                  <button onClick={() => markStatus(e, "iptal")} className="px-2.5 py-1 border border-border text-secondary hover:bg-background font-medium rounded-full">İptal</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={attendancePopup !== null} onClose={closeAttendancePopup} title="Etüt Yoklaması" icon={CalendarClock} maxWidth="max-w-2xl">
        {attendancePopup && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-slate-50 border border-slate-200 px-3 py-2 flex justify-between"><span className="text-slate-500">Ders</span><span className="font-semibold text-slate-900">{attendancePopup.lesson}</span></div>
              <div className="bg-slate-50 border border-slate-200 px-3 py-2 flex justify-between"><span className="text-slate-500">Saat</span><span className="font-semibold text-slate-900">{attendancePopup.start} - {attendancePopup.end}</span></div>
            </div>
            <div>
              <p className="text-[10px] font-mono text-slate-500 uppercase mb-2">Yoklama</p>
              <div className="space-y-1 max-h-48 overflow-y-auto border border-slate-100 p-2">
                {attendanceTargets.length === 0 && <p className="text-slate-400">Bu etüde kayıtlı öğrenci bulunamadı.</p>}
                {attendanceTargets.map((s, i) => (
                  <label key={s.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0 cursor-pointer">
                    <span className="font-medium text-slate-800">{i + 1}. {s.name}</span>
                    <span className="flex items-center gap-1.5 text-[10px] text-slate-500 p-1.5 -m-1.5">
                      <input type="checkbox" checked={absentIds.has(s.id)} onChange={() => toggleAbsent(s.id)} className="accent-slate-900 w-4 h-4" />
                      Gelmedi
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="border-t border-slate-200 pt-3 flex justify-end gap-2">
              <button onClick={closeAttendancePopup} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">Kapat</button>
              <button onClick={kaydetYoklama} className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">
                <Save className="w-3.5 h-3.5" />
                <span>Kaydet</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={statusPopup !== null} onClose={closeStatusPopup} title="Etüt Tamamlandı mı?" icon={CalendarClock} maxWidth="max-w-md">
        {statusPopup && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              <strong className="text-slate-900">{statusPopup.lesson} {statusPopup.topic ? `— ${statusPopup.topic}` : ""}</strong> etüdünün
              bitiş saati geçti ({formatDate(statusPopup.date)}, {statusPopup.start}-{statusPopup.end}). Durumu işaretleyin:
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => markStatus(statusPopup, "ertelendi")} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">Ertelendi</button>
              <button onClick={() => markStatus(statusPopup, "iptal")} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
              <button onClick={() => markStatus(statusPopup, "yapildi")} className="px-3 py-2 bg-emerald-600 text-white hover:bg-emerald-700 font-medium">Yapıldı</button>
            </div>
          </div>
        )}
      </Modal>

      <Toast message={toast} />
    </>
  );
}
