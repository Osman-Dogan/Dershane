import { createClient } from "./supabase/client";
import { getSession } from "./session";
import { getActiveAcademicYearIdForSession } from "./academic-year";

export interface KarneTopicRow {
  ders: string;
  konu: string;
  basari: number; // 0-100
}

export interface KarneRecord {
  id: string;
  examId: string;
  studentId: string;
  fileName: string;
  puan?: number;
  genelSira?: number;
  topics: KarneTopicRow[];
}

export const KARNE_EVENT = "dershane-karne-updated";

interface KarneRecordRow {
  id: string;
  exam_id: string;
  student_id: string;
  file_name: string | null;
  puan: number | null;
  genel_sira: number | null;
  karne_topics: { ders: string | null; konu: string | null; basari: number | null }[];
}

function rowToKarne(r: KarneRecordRow): KarneRecord {
  return {
    id: r.id,
    examId: r.exam_id,
    studentId: r.student_id,
    fileName: r.file_name ?? "",
    puan: r.puan ?? undefined,
    genelSira: r.genel_sira ?? undefined,
    topics: (r.karne_topics ?? []).map((t) => ({ ders: t.ders ?? "", konu: t.konu ?? "", basari: t.basari ?? 0 })),
  };
}

const KARNE_COLUMNS = "id, exam_id, student_id, file_name, puan, genel_sira, karne_topics(ders, konu, basari)";

// Yalnızca aktif eğitim yılındaki denemelerin karneleri döner (karne_records'ta
// academic_year_id yok — exams.academic_year_id üzerinden inner join ile filtrelenir).
export async function getKarneRecords(): Promise<KarneRecord[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("karne_records")
    .select(`${KARNE_COLUMNS}, exams!inner(academic_year_id)`)
    .eq("exams.academic_year_id", academicYearId)
    .is("deleted_at", null);
  if (error || !data) return [];
  return (data as unknown as KarneRecordRow[]).map(rowToKarne);
}

export async function addKarneRecords(records: Omit<KarneRecord, "id">[]): Promise<KarneRecord[]> {
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  if (records.length === 0) return [];
  const supabase = createClient();

  // Öğrenci başına ayrı ayrı insert yerine tek bir toplu insert — bir sınıfın
  // tüm karneleri (30+ öğrenci) tek seferde yazılır, tek tek beklenmez.
  const { data: insertedRecords, error: recordsError } = await supabase
    .from("karne_records")
    .insert(
      records.map((r) => ({
        school_id: session.schoolId,
        exam_id: r.examId,
        student_id: r.studentId,
        file_name: r.fileName,
        puan: r.puan ?? null,
        genel_sira: r.genelSira ?? null,
      }))
    )
    .select("id");
  if (recordsError || !insertedRecords || insertedRecords.length !== records.length) {
    throw new Error(recordsError?.message ?? "Karne kaydedilemedi.");
  }

  const results: KarneRecord[] = records.map((r, i) => ({ id: insertedRecords[i].id as string, ...r }));

  const topicRows = results.flatMap((r) =>
    r.topics.map((t) => ({ karne_record_id: r.id, ders: t.ders, konu: t.konu, basari: t.basari }))
  );
  if (topicRows.length > 0) {
    const { error: topicsError } = await supabase.from("karne_topics").insert(topicRows);
    if (topicsError) throw new Error(topicsError.message);
  }

  window.dispatchEvent(new Event(KARNE_EVENT));
  return results;
}

export async function getKarneForStudentExam(examId: string, studentId: string): Promise<KarneRecord | undefined> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("karne_records")
    .select(KARNE_COLUMNS)
    .eq("exam_id", examId)
    .eq("student_id", studentId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error || !data) return undefined;
  return rowToKarne(data as unknown as KarneRecordRow);
}

export async function getKarnesForExam(examId: string): Promise<KarneRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("karne_records")
    .select(KARNE_COLUMNS)
    .eq("exam_id", examId)
    .is("deleted_at", null);
  if (error || !data) return [];
  return (data as unknown as KarneRecordRow[]).map(rowToKarne);
}

export async function getKarnesForStudent(studentId: string): Promise<KarneRecord[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("karne_records")
    .select(`${KARNE_COLUMNS}, exams!inner(academic_year_id)`)
    .eq("student_id", studentId)
    .eq("exams.academic_year_id", academicYearId)
    .is("deleted_at", null);
  if (error || !data) return [];
  return (data as unknown as KarneRecordRow[]).map(rowToKarne);
}

// Kayıt kaldırılmaz — deletedAt ile işaretlenir (yanlışlıkla silmeye karşı koruma).
export async function deleteKarnesForExam(examId: string): Promise<void> {
  const supabase = createClient();
  await supabase.from("karne_records").update({ deleted_at: new Date().toISOString() }).eq("exam_id", examId);
  window.dispatchEvent(new Event(KARNE_EVENT));
}
