import type { ClassInfo, Exam, ExamResult, ExamType, Student, StudentAlan } from "./types";
import { createClient } from "./supabase/client";
import { getSession } from "./session";
import { getActiveAcademicYearIdForSession, getActiveYear } from "./academic-year";

export const ROSTER_EVENT = "dershane-roster-changed";
export const EXAM_EVENT = "dershane-exams-updated";

// className()/classGrade() birçok yerde senkron/render-içi çağrılıyor;
// getClasses() bu önbelleği tazeler. Eskiden her çağrıda ağa gidiyordu (bu
// değişken sadece hata durumunda yedek olarak okunuyordu) — artık TTL süresi
// içinde ve okul değişmediği sürece ağ isteği hiç atılmaz; ROSTER_EVENT
// (sınıf/öğrenci ekle-sil-güncelle) tetiklendiğinde önbellek anında geçersiz
// kılınır, böylece bayatlık riski olmadan gereksiz tekrar sorgular önlenir.
const CACHE_TTL_MS = 30000;
interface CacheEntry<T> {
  schoolId: string | null;
  data: T;
  fetchedAt: number;
}
let classesCache: CacheEntry<ClassInfo[]> | null = null;

function isFresh<T>(entry: CacheEntry<T> | null, schoolId: string | null): boolean {
  return entry !== null && entry.schoolId === schoolId && Date.now() - entry.fetchedAt < CACHE_TTL_MS;
}

if (typeof window !== "undefined") {
  window.addEventListener(ROSTER_EVENT, () => {
    classesCache = null;
    studentsCache = null;
  });
}

export async function getClasses(): Promise<ClassInfo[]> {
  const schoolId = getSession()?.schoolId ?? null;
  const cached = classesCache;
  if (isFresh(cached, schoolId)) return cached!.data;
  const supabase = createClient();
  const { data, error } = await supabase.from("classes").select("id, name").is("deleted_at", null).order("name");
  if (error || !data) return cached?.data ?? [];
  classesCache = { schoolId, data: data as ClassInfo[], fetchedAt: Date.now() };
  return classesCache.data;
}

export async function addClass(name: string): Promise<ClassInfo> {
  const session = getSession();
  const supabase = createClient();
  const { data, error } = await supabase
    .from("classes")
    .insert({ name, school_id: session?.schoolId })
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? "Sınıf eklenemedi.");
  window.dispatchEvent(new Event(ROSTER_EVENT));
  return data as ClassInfo;
}

export async function updateClass(id: string, name: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("classes").update({ name }).eq("id", id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(ROSTER_EVENT));
}

interface StudentRow {
  id: string;
  name: string;
  class_id: string;
  school_no: string | null;
  tc: string | null;
  tel: string | null;
  veli: string | null;
  veli_tel: string | null;
  email: string | null;
  address: string | null;
  alan: StudentAlan | null;
  auth_user_id: string | null;
}

function rowToStudent(r: StudentRow): Student {
  return {
    id: r.id,
    name: r.name,
    classId: r.class_id,
    schoolNo: r.school_no ?? "",
    tc: r.tc ?? "",
    tel: r.tel ?? "",
    veli: r.veli ?? "",
    veliTel: r.veli_tel ?? "",
    email: r.email ?? "",
    address: r.address ?? "",
    alan: r.alan ?? undefined,
    hasAccount: r.auth_user_id !== null,
  };
}

const STUDENT_COLUMNS = "id, name, class_id, school_no, tc, tel, veli, veli_tel, email, address, alan, auth_user_id";

let studentsCache: CacheEntry<Student[]> | null = null;

export async function getStudents(): Promise<Student[]> {
  const schoolId = getSession()?.schoolId ?? null;
  const cached = studentsCache;
  if (isFresh(cached, schoolId)) return cached!.data;
  const supabase = createClient();
  const { data, error } = await supabase.from("students").select(STUDENT_COLUMNS).is("deleted_at", null).order("name");
  if (error || !data) return cached?.data ?? [];
  studentsCache = { schoolId, data: (data as StudentRow[]).map(rowToStudent), fetchedAt: Date.now() };
  return studentsCache.data;
}

export async function addStudent(data: Omit<Student, "id" | "hasAccount">): Promise<Student> {
  const session = getSession();
  const supabase = createClient();
  const { data: row, error } = await supabase
    .from("students")
    .insert({
      school_id: session?.schoolId,
      class_id: data.classId,
      name: data.name,
      school_no: data.schoolNo,
      tc: data.tc,
      tel: data.tel,
      veli: data.veli,
      veli_tel: data.veliTel,
      email: data.email,
      address: data.address,
      alan: data.alan ?? null,
    })
    .select(STUDENT_COLUMNS)
    .single();
  if (error || !row) throw new Error(error?.message ?? "Öğrenci eklenemedi.");
  window.dispatchEvent(new Event(ROSTER_EVENT));
  return rowToStudent(row as StudentRow);
}

export async function updateStudent(id: string, data: Partial<Omit<Student, "id">>): Promise<void> {
  const supabase = createClient();
  const patch: Record<string, unknown> = {};
  if (data.classId !== undefined) patch.class_id = data.classId;
  if (data.name !== undefined) patch.name = data.name;
  if (data.schoolNo !== undefined) patch.school_no = data.schoolNo;
  if (data.tc !== undefined) patch.tc = data.tc;
  if (data.tel !== undefined) patch.tel = data.tel;
  if (data.veli !== undefined) patch.veli = data.veli;
  if (data.veliTel !== undefined) patch.veli_tel = data.veliTel;
  if (data.email !== undefined) patch.email = data.email;
  if (data.address !== undefined) patch.address = data.address;
  if (data.alan !== undefined) patch.alan = data.alan;
  const { error } = await supabase.from("students").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(ROSTER_EVENT));
}

// Öğrenci silme: kayıt gerçekten kaldırılmaz — deleted_at damgalanır.
export async function deleteStudent(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("students").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(ROSTER_EVENT));
}

async function resolveAcademicYearId(schoolId: string, label: string): Promise<string | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from("academic_years")
    .select("id")
    .eq("school_id", schoolId)
    .eq("label", label)
    .single();
  return data?.id ?? null;
}

interface ExamRow {
  id: string;
  name: string;
  date: string;
  type: ExamType;
  exam_classes: { class_id: string }[];
}

function rowToExam(r: ExamRow): Exam {
  return { id: r.id, name: r.name, date: r.date, type: r.type, classIds: (r.exam_classes ?? []).map((c) => c.class_id) };
}

const EXAM_COLUMNS = "id, name, date, type, exam_classes(class_id)";

// Sadece aktif eğitim yılının denemeleri döner — eski localStorage'daki
// "her yıl kendi kutusunda" izolasyonuyla aynı davranış.
export async function getAllExams(): Promise<Exam[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("exams")
    .select(EXAM_COLUMNS)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as ExamRow[]).map(rowToExam);
}

export async function getExamById(id: string): Promise<Exam | undefined> {
  const supabase = createClient();
  const { data, error } = await supabase.from("exams").select(EXAM_COLUMNS).eq("id", id).is("deleted_at", null).single();
  if (error || !data) return undefined;
  return rowToExam(data as unknown as ExamRow);
}

function rowToResult(r: {
  exam_id: string;
  student_id: string;
  turkce: number;
  matematik: number;
  sosyal: number;
  fen: number;
}): ExamResult {
  return { examId: r.exam_id, studentId: r.student_id, turkce: r.turkce, matematik: r.matematik, sosyal: r.sosyal, fen: r.fen };
}

const RESULT_COLUMNS = "exam_id, student_id, turkce, matematik, sosyal, fen";

export async function getResultsForExam(examId: string): Promise<ExamResult[]> {
  const supabase = createClient();
  const { data, error } = await supabase.from("exam_results").select(RESULT_COLUMNS).eq("exam_id", examId);
  if (error || !data) return [];
  return data.map(rowToResult);
}

// Yalnızca aktif eğitim yılındaki denemelerin sonuçları döner (exam_results'ta
// academic_year_id yok — exams.academic_year_id üzerinden inner join ile filtrelenir).
export async function getResultsForStudent(studentId: string): Promise<ExamResult[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("exam_results")
    .select(`${RESULT_COLUMNS}, exams!inner(academic_year_id)`)
    .eq("student_id", studentId)
    .eq("exams.academic_year_id", academicYearId);
  if (error || !data) return [];
  return data.map(rowToResult);
}

export interface NewExamInput {
  name: string;
  date: string;
  type: ExamType;
  classIds: string[];
}

export interface NewExamResultInput {
  studentId: string;
  turkce: number;
  matematik: number;
  sosyal: number;
  fen: number;
}

export async function saveUploadedExam(exam: NewExamInput, results: NewExamResultInput[]): Promise<Exam> {
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  const supabase = createClient();
  const academicYearId = await resolveAcademicYearId(session.schoolId, getActiveYear());

  const { data: examRow, error } = await supabase
    .from("exams")
    .insert({
      school_id: session.schoolId,
      academic_year_id: academicYearId,
      name: exam.name,
      date: exam.date,
      type: exam.type,
    })
    .select()
    .single();
  if (error || !examRow) throw new Error(error?.message ?? "Deneme kaydedilemedi.");

  if (exam.classIds.length > 0) {
    await supabase.from("exam_classes").insert(exam.classIds.map((classId) => ({ exam_id: examRow.id, class_id: classId })));
  }
  if (results.length > 0) {
    await supabase.from("exam_results").insert(
      results.map((r) => ({
        exam_id: examRow.id,
        student_id: r.studentId,
        turkce: r.turkce,
        matematik: r.matematik,
        sosyal: r.sosyal,
        fen: r.fen,
      }))
    );
  }
  window.dispatchEvent(new Event(EXAM_EVENT));
  return { id: examRow.id, name: examRow.name, date: examRow.date, type: examRow.type, classIds: exam.classIds };
}

export function className(classId: string): string {
  return classesCache?.data.find((c) => c.id === classId)?.name ?? "-";
}

export function classGrade(classId: string): number {
  return parseInt(className(classId), 10) || 0;
}

export function examClassNames(exam: Exam): string {
  return exam.classIds.map(className).join(", ") || "-";
}

export function examGrades(exam: Exam): number[] {
  return [...new Set(exam.classIds.map(classGrade))];
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

export function totalNet(r: { turkce: number; matematik: number; sosyal: number; fen: number }): number {
  return Math.round((r.turkce + r.matematik + r.sosyal + r.fen) * 100) / 100;
}
