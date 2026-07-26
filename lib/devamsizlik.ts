import { createClient } from "./supabase/client";
import { getSession } from "./session";
import { getActiveAcademicYearIdForSession, resolveActiveAcademicYearId } from "./academic-year";

// Sadece devamsız (gelmedi) işaretlenen öğrenciler için kayıt oluşturulur —
// gelen öğrenciler için ayrıca bir "geldi" kaydı tutulmaz (istisna bazlı
// yoklama, mevcut sistemlerin genel yaklaşımı).
export interface DevamsizlikKaydi {
  id: string;
  oturumId: string; // lib/ders-oturumlari.ts DersOturumu.id
  slotId: string;
  date: string; // ISO: 2026-07-12
  classId: string;
  lesson: string;
  studentId: string;
  studentName: string;
  teacherId?: string;
  teacherName: string;
  deletedAt?: string; // soft delete: dolu ise silinmiş sayılır, kayıt kaldırılmaz
}

export const DEVAMSIZLIK_EVENT = "dershane-devamsizlik-updated";

interface DevamsizlikRow {
  id: string;
  oturum_id: string;
  slot_id: string;
  date: string;
  class_id: string;
  lesson: string | null;
  student_id: string;
  student_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  deleted_at: string | null;
}

function rowToKayit(r: DevamsizlikRow): DevamsizlikKaydi {
  return {
    id: r.id,
    oturumId: r.oturum_id,
    slotId: r.slot_id,
    date: r.date,
    classId: r.class_id,
    lesson: r.lesson ?? "",
    studentId: r.student_id,
    studentName: r.student_name ?? "",
    teacherId: r.teacher_id ?? undefined,
    teacherName: r.teacher_name ?? "",
    deletedAt: r.deleted_at ?? undefined,
  };
}

const DEVAMSIZLIK_COLUMNS =
  "id, oturum_id, slot_id, date, class_id, lesson, student_id, student_name, teacher_id, teacher_name, deleted_at";

export async function getDevamsizlikKayitlari(): Promise<DevamsizlikKaydi[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("devamsizlik")
    .select(DEVAMSIZLIK_COLUMNS)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null);
  if (error || !data) return [];
  return (data as unknown as DevamsizlikRow[]).map(rowToKayit);
}

export async function getDevamsizlikForStudent(studentId: string): Promise<DevamsizlikKaydi[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("devamsizlik")
    .select(DEVAMSIZLIK_COLUMNS)
    .eq("student_id", studentId)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as DevamsizlikRow[]).map(rowToKayit);
}

export async function getDevamsizlikForClass(classId: string): Promise<DevamsizlikKaydi[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("devamsizlik")
    .select(DEVAMSIZLIK_COLUMNS)
    .eq("class_id", classId)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as DevamsizlikRow[]).map(rowToKayit);
}

export async function addDevamsizlikKayitlari(inputs: Omit<DevamsizlikKaydi, "id">[]): Promise<DevamsizlikKaydi[]> {
  if (inputs.length === 0) return [];
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  const supabase = createClient();
  const academicYearId = await resolveActiveAcademicYearId(session.schoolId);
  const rows = inputs.map((input) => ({
    school_id: session.schoolId,
    academic_year_id: academicYearId,
    oturum_id: input.oturumId,
    slot_id: input.slotId,
    date: input.date,
    class_id: input.classId,
    lesson: input.lesson,
    student_id: input.studentId,
    student_name: input.studentName,
    teacher_id: input.teacherId || null,
    teacher_name: input.teacherName,
  }));
  const { data, error } = await supabase.from("devamsizlik").insert(rows).select(DEVAMSIZLIK_COLUMNS);
  if (error || !data) throw new Error(error?.message ?? "Devamsızlık kaydedilemedi.");
  window.dispatchEvent(new Event(DEVAMSIZLIK_EVENT));
  return (data as unknown as DevamsizlikRow[]).map(rowToKayit);
}

// Kayıt kaldırılmaz — deletedAt ile işaretlenir (yanlışlıkla silmeye karşı koruma).
export async function deleteDevamsizlikKaydi(id: string): Promise<void> {
  const supabase = createClient();
  await supabase.from("devamsizlik").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  window.dispatchEvent(new Event(DEVAMSIZLIK_EVENT));
}
