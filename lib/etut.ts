import { createClient } from "./supabase/client";
import { getSession } from "./session";
import { getActiveAcademicYearIdForSession, resolveActiveAcademicYearId } from "./academic-year";

export type EtutStatus = "planlandi" | "yapildi" | "iptal" | "ertelendi";
export type EtutAssignType = "classes" | "students";

export interface Etut {
  id: string;
  date: string; // ISO: 2026-07-12
  start: string; // "14:00"
  end: string; // "15:30"
  teacherId: string;
  lesson: string;
  topic: string;
  assignType: EtutAssignType;
  classIds: string[];
  studentIds: string[];
  status: EtutStatus;
  note?: string;
}

export const ETUT_EVENT = "dershane-etut-updated";

interface EtutRow {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  teacher_id: string;
  lesson: string | null;
  topic: string | null;
  assign_type: EtutAssignType;
  status: EtutStatus;
  note: string | null;
  etut_classes: { class_id: string }[];
  etut_students: { student_id: string }[];
}

const ETUT_COLUMNS =
  "id, date, start_time, end_time, teacher_id, lesson, topic, assign_type, status, note, etut_classes(class_id), etut_students(student_id)";

function rowToEtut(r: EtutRow): Etut {
  return {
    id: r.id,
    date: r.date,
    start: r.start_time?.slice(0, 5) ?? "",
    end: r.end_time?.slice(0, 5) ?? "",
    teacherId: r.teacher_id,
    lesson: r.lesson ?? "",
    topic: r.topic ?? "",
    assignType: r.assign_type,
    classIds: (r.etut_classes ?? []).map((c) => c.class_id),
    studentIds: (r.etut_students ?? []).map((s) => s.student_id),
    status: r.status,
    note: r.note ?? undefined,
  };
}

export async function getEtutler(): Promise<Etut[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("etuts")
    .select(ETUT_COLUMNS)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as EtutRow[]).map(rowToEtut);
}

export async function addEtut(input: Omit<Etut, "id">): Promise<Etut> {
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  const supabase = createClient();
  const academicYearId = await resolveActiveAcademicYearId(session.schoolId);
  const { data, error } = await supabase
    .from("etuts")
    .insert({
      school_id: session.schoolId,
      academic_year_id: academicYearId,
      date: input.date,
      start_time: input.start,
      end_time: input.end,
      teacher_id: input.teacherId,
      lesson: input.lesson,
      topic: input.topic,
      assign_type: input.assignType,
      status: input.status,
      note: input.note || null,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Etüt kaydedilemedi.");
  const etutId = data.id as string;

  if (input.classIds.length > 0) {
    await supabase.from("etut_classes").insert(input.classIds.map((class_id) => ({ etut_id: etutId, class_id })));
  }
  if (input.studentIds.length > 0) {
    await supabase.from("etut_students").insert(input.studentIds.map((student_id) => ({ etut_id: etutId, student_id })));
  }
  window.dispatchEvent(new Event(ETUT_EVENT));
  return { id: etutId, ...input };
}

export async function updateEtutStatus(id: string, status: EtutStatus): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("etuts").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(ETUT_EVENT));
}

// Etüt silme: kayıt gerçekten kaldırılmaz — deleted_at damgalanır.
export async function deleteEtut(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("etuts").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(ETUT_EVENT));
}

export async function getEtutlerForStudent(studentId: string, studentClassId: string): Promise<Etut[]> {
  const all = await getEtutler();
  return all.filter((e) => e.studentIds.includes(studentId) || e.classIds.includes(studentClassId));
}
