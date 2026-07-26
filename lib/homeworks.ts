import { createClient } from "./supabase/client";
import { getSession } from "./session";
import { getActiveAcademicYearIdForSession, resolveActiveAcademicYearId } from "./academic-year";
import { className } from "./data";
import type { Homework } from "./types";

export const HOMEWORK_EVENT = "dershane-homeworks-updated";

interface HomeworkRow {
  id: string;
  title: string;
  lesson: string | null;
  class_id: string | null;
  due_date: string | null;
  type: "class" | "student";
  description: string | null;
  created_by: string | null;
  homework_students: { student_id: string }[];
  homework_progress: { student_id: string; done: boolean }[];
}

const HOMEWORK_COLUMNS =
  "id, title, lesson, class_id, due_date, type, description, created_by, homework_students(student_id), homework_progress(student_id, done)";

function rowToHomework(r: HomeworkRow): Homework {
  const progress: Record<string, boolean> = {};
  for (const p of r.homework_progress ?? []) progress[p.student_id] = p.done;
  return {
    id: r.id,
    title: r.title,
    lesson: r.lesson ?? "",
    class: r.class_id ? className(r.class_id) : "-",
    dueDate: r.due_date ?? "",
    type: r.type,
    studentIds: (r.homework_students ?? []).map((s) => s.student_id),
    progress,
    desc: r.description ?? undefined,
    createdBy: r.created_by ?? undefined,
  };
}

export async function getHomeworks(): Promise<Homework[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("homeworks")
    .select(HOMEWORK_COLUMNS)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("due_date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as HomeworkRow[]).map(rowToHomework);
}

export async function addHomework(input: Omit<Homework, "id">): Promise<Homework> {
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  const supabase = createClient();
  const academicYearId = await resolveActiveAcademicYearId(session.schoolId);
  const { data: classRow } = await supabase
    .from("classes")
    .select("id")
    .eq("school_id", session.schoolId)
    .eq("name", input.class)
    .is("deleted_at", null)
    .maybeSingle();

  const { data, error } = await supabase
    .from("homeworks")
    .insert({
      school_id: session.schoolId,
      academic_year_id: academicYearId,
      title: input.title,
      lesson: input.lesson,
      class_id: classRow?.id ?? null,
      due_date: input.dueDate,
      type: input.type,
      description: input.desc || null,
      created_by: input.createdBy ?? null,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Ödev kaydedilemedi.");
  const homeworkId = data.id as string;

  if (input.type === "student" && input.studentIds.length > 0) {
    await supabase
      .from("homework_students")
      .insert(input.studentIds.map((student_id) => ({ homework_id: homeworkId, student_id })));
  }
  const progressEntries = Object.entries(input.progress);
  if (progressEntries.length > 0) {
    await supabase
      .from("homework_progress")
      .insert(progressEntries.map(([student_id, done]) => ({ homework_id: homeworkId, student_id, done })));
  }
  window.dispatchEvent(new Event(HOMEWORK_EVENT));
  return { id: homeworkId, ...input };
}

export async function updateHomeworkProgress(id: string, progress: Record<string, boolean>): Promise<void> {
  const supabase = createClient();
  const rows = Object.entries(progress).map(([student_id, done]) => ({ homework_id: id, student_id, done }));
  if (rows.length > 0) {
    const { error } = await supabase.from("homework_progress").upsert(rows, { onConflict: "homework_id,student_id" });
    if (error) throw new Error(error.message);
  }
  window.dispatchEvent(new Event(HOMEWORK_EVENT));
}

// Ödev silme: kayıt gerçekten kaldırılmaz — deleted_at damgalanır.
export async function deleteHomework(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("homeworks").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(HOMEWORK_EVENT));
}

// Bir öğrenciye atanmış ödevler — atama tipi (sınıf/öğrenci) fark etmeksizin
// homework_progress kaydında o öğrencinin id'si varsa ona atanmış demektir.
export async function getHomeworksForStudent(studentId: string): Promise<Homework[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data: progressRows } = await supabase.from("homework_progress").select("homework_id").eq("student_id", studentId);
  const ids = [...new Set((progressRows ?? []).map((p) => p.homework_id as string))];
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("homeworks")
    .select(HOMEWORK_COLUMNS)
    .in("id", ids)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("due_date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as HomeworkRow[]).map(rowToHomework);
}
