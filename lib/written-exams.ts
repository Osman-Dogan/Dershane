import { createClient } from "./supabase/client";
import { getSession } from "./session";
import { getActiveAcademicYearIdForSession, resolveActiveAcademicYearId } from "./academic-year";
import type { WrittenExam } from "./types";

export const WRITTEN_EXAMS_EVENT = "dershane-written-exams-updated";

const DEFAULT_LESSONS = [
  "Matematik",
  "Fizik",
  "Kimya",
  "Biyoloji",
  "Türkçe",
  "Edebiyat",
  "Tarih",
  "Coğrafya",
  "İngilizce",
];

export async function getLessons(): Promise<string[]> {
  const session = getSession();
  if (!session?.schoolId) return DEFAULT_LESSONS;
  const supabase = createClient();
  const { data, error } = await supabase.from("lessons").select("name").eq("school_id", session.schoolId).order("name");
  if (error) return DEFAULT_LESSONS;
  if (data && data.length > 0) return data.map((l) => l.name as string);
  // İlk kullanım: varsayılan ders listesi bu okul için kalıcı hale getirilir.
  await supabase.from("lessons").insert(DEFAULT_LESSONS.map((name) => ({ school_id: session.schoolId, name })));
  return DEFAULT_LESSONS;
}

export async function addLesson(name: string): Promise<void> {
  const session = getSession();
  if (!session?.schoolId) return;
  const supabase = createClient();
  await supabase.from("lessons").insert({ school_id: session.schoolId, name });
  window.dispatchEvent(new Event(WRITTEN_EXAMS_EVENT));
}

export async function removeLesson(name: string): Promise<void> {
  const session = getSession();
  if (!session?.schoolId) return;
  const supabase = createClient();
  await supabase.from("lessons").delete().eq("school_id", session.schoolId).eq("name", name);
  window.dispatchEvent(new Event(WRITTEN_EXAMS_EVENT));
}

interface WrittenExamRow {
  id: string;
  student_id: string;
  lesson: string;
  exam_type: string;
  date: string;
  score: number;
  description: string | null;
  created_by: string | null;
}

function rowToWrittenExam(r: WrittenExamRow): WrittenExam {
  return {
    id: r.id,
    studentId: r.student_id,
    lesson: r.lesson,
    examType: r.exam_type,
    date: r.date,
    score: r.score,
    desc: r.description ?? undefined,
    createdBy: r.created_by ?? undefined,
  };
}

const WRITTEN_EXAM_COLUMNS = "id, student_id, lesson, exam_type, date, score, description, created_by";

export async function getWrittenExams(): Promise<WrittenExam[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("written_exams")
    .select(WRITTEN_EXAM_COLUMNS)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as WrittenExamRow[]).map(rowToWrittenExam);
}

export async function addWrittenExam(input: Omit<WrittenExam, "id">): Promise<WrittenExam> {
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  const supabase = createClient();
  const academicYearId = await resolveActiveAcademicYearId(session.schoolId);
  const { data, error } = await supabase
    .from("written_exams")
    .insert({
      school_id: session.schoolId,
      academic_year_id: academicYearId,
      student_id: input.studentId,
      lesson: input.lesson,
      exam_type: input.examType,
      date: input.date,
      score: input.score,
      description: input.desc ?? null,
      created_by: input.createdBy ?? null,
    })
    .select(WRITTEN_EXAM_COLUMNS)
    .single();
  if (error || !data) throw new Error(error?.message ?? "Yazılı kaydedilemedi.");
  window.dispatchEvent(new Event(WRITTEN_EXAMS_EVENT));
  return rowToWrittenExam(data as unknown as WrittenExamRow);
}

export async function updateWrittenExam(id: string, input: Omit<WrittenExam, "id">): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("written_exams")
    .update({
      student_id: input.studentId,
      lesson: input.lesson,
      exam_type: input.examType,
      date: input.date,
      score: input.score,
      description: input.desc ?? null,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(WRITTEN_EXAMS_EVENT));
}

// Yazılı kaydı silme: kayıt gerçekten kaldırılmaz — deleted_at damgalanır.
export async function deleteWrittenExam(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("written_exams").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(WRITTEN_EXAMS_EVENT));
}

export async function getWrittenExamsForStudent(studentId: string): Promise<WrittenExam[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("written_exams")
    .select(WRITTEN_EXAM_COLUMNS)
    .eq("student_id", studentId)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as WrittenExamRow[]).map(rowToWrittenExam);
}

export async function isLessonInUse(name: string): Promise<boolean> {
  const supabase = createClient();
  const { count, error } = await supabase
    .from("written_exams")
    .select("id", { count: "exact", head: true })
    .eq("lesson", name)
    .is("deleted_at", null);
  if (error) return false;
  return (count ?? 0) > 0;
}
