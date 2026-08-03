import { createClient } from "./supabase/client";

export const ETUT_ATTENDANCE_EVENT = "dershane-etut-attendance-updated";

export interface EtutAttendanceRecord {
  studentId: string;
  attended: boolean;
}

// Bir etüt için yoklama girilip girilmediğini/kimin geldiğini döner —
// key: student_id, value: attended.
export async function getAttendanceForEtut(etutId: string): Promise<Map<string, boolean>> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("etut_attendance")
    .select("student_id, attended")
    .eq("etut_id", etutId);
  if (error || !data) return new Map();
  return new Map(data.map((r) => [r.student_id as string, r.attended as boolean]));
}

// Birden fazla etüt için tek sorguda yoklama haritası (öğrenci profili /
// liste sayfalarında N+1 sorgu önlemek için).
export async function getAttendanceForEtutler(etutIds: string[]): Promise<Map<string, Map<string, boolean>>> {
  if (etutIds.length === 0) return new Map();
  const supabase = createClient();
  const { data, error } = await supabase
    .from("etut_attendance")
    .select("etut_id, student_id, attended")
    .in("etut_id", etutIds);
  if (error || !data) return new Map();
  const result = new Map<string, Map<string, boolean>>();
  for (const r of data) {
    const etutId = r.etut_id as string;
    if (!result.has(etutId)) result.set(etutId, new Map());
    result.get(etutId)!.set(r.student_id as string, r.attended as boolean);
  }
  return result;
}

// Bir öğrencinin tüm etütlerdeki yoklama durumu — key: etut_id.
export async function getAttendanceForStudent(studentId: string): Promise<Map<string, boolean>> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("etut_attendance")
    .select("etut_id, attended")
    .eq("student_id", studentId);
  if (error || !data) return new Map();
  return new Map(data.map((r) => [r.etut_id as string, r.attended as boolean]));
}

// Yoklama kaydeder/günceller (upsert) — bir etüt için tüm hedef öğrenciler
// tek seferde yazılır (varsayılan: geldi, sadece işaretlenenler gelmedi).
export async function saveAttendance(etutId: string, records: EtutAttendanceRecord[]): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("etut_attendance")
    .upsert(
      records.map((r) => ({ etut_id: etutId, student_id: r.studentId, attended: r.attended })),
      { onConflict: "etut_id,student_id" }
    );
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(ETUT_ATTENDANCE_EVENT));
}
