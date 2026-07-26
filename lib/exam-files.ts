// Deneme PDF'i ve öğrenci karne PDF'leri Supabase Storage'da tutulur
// (exam-pdfs / karne-pdfs bucket'ları — bkz. supabase/migrations/0008).
// Yol düzeni: exam-pdfs/{school_id}/{exam_id}/exam.pdf,
// karne-pdfs/{school_id}/{exam_id}/{student_id}/karne.pdf.

import { createClient } from "./supabase/client";
import { getSession } from "./session";

const EXAM_BUCKET = "exam-pdfs";
const KARNE_BUCKET = "karne-pdfs";

function examPath(schoolId: string, examId: string): string {
  return `${schoolId}/${examId}/exam.pdf`;
}

function karnePath(schoolId: string, examId: string, studentId: string): string {
  return `${schoolId}/${examId}/${studentId}/karne.pdf`;
}

export interface ExamPdfRecord {
  examId: string;
  fileName: string;
  blob: Blob;
}

export interface KarnePdfRecord {
  id: string;
  examId: string;
  studentId: string;
  studentName: string;
  fileName: string;
  blob: Blob;
}

export async function saveExamPdf(examId: string, file: File): Promise<void> {
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  const supabase = createClient();
  const path = examPath(session.schoolId, examId);
  const { error } = await supabase.storage
    .from(EXAM_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type || "application/pdf" });
  if (error) throw new Error(error.message);
  await supabase.from("exams").update({ exam_pdf_path: path }).eq("id", examId);
}

export async function getExamPdf(examId: string): Promise<ExamPdfRecord | undefined> {
  const supabase = createClient();
  const { data: examRow } = await supabase.from("exams").select("name, exam_pdf_path").eq("id", examId).maybeSingle();
  if (!examRow?.exam_pdf_path) return undefined;
  const { data, error } = await supabase.storage.from(EXAM_BUCKET).download(examRow.exam_pdf_path);
  if (error || !data) return undefined;
  return { examId, fileName: `${examRow.name || "deneme"}.pdf`, blob: data };
}

export async function deleteExamPdf(examId: string): Promise<void> {
  const session = getSession();
  if (!session?.schoolId) return;
  const supabase = createClient();
  await supabase.storage.from(EXAM_BUCKET).remove([examPath(session.schoolId, examId)]);
  await supabase.from("exams").update({ exam_pdf_path: null }).eq("id", examId);
}

export async function saveKarnePdf(examId: string, studentId: string, studentName: string, file: File): Promise<void> {
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  const supabase = createClient();
  const path = karnePath(session.schoolId, examId, studentId);
  const { error } = await supabase.storage
    .from(KARNE_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type || "application/pdf" });
  if (error) throw new Error(error.message);
  await supabase
    .from("karne_records")
    .update({ pdf_storage_path: path })
    .eq("exam_id", examId)
    .eq("student_id", studentId);
}

interface KarneRecordWithStudent {
  student_id: string;
  file_name: string | null;
  pdf_storage_path: string | null;
  students: { name: string } | null;
}

export async function getKarnePdfsForExam(examId: string): Promise<KarnePdfRecord[]> {
  const supabase = createClient();
  const { data: records, error } = await supabase
    .from("karne_records")
    .select("student_id, file_name, pdf_storage_path, students(name)")
    .eq("exam_id", examId)
    .not("pdf_storage_path", "is", null)
    .is("deleted_at", null);
  if (error || !records) return [];
  const downloads = await Promise.all(
    (records as unknown as KarneRecordWithStudent[]).map(async (r) => {
      if (!r.pdf_storage_path) return null;
      const { data, error: dlErr } = await supabase.storage.from(KARNE_BUCKET).download(r.pdf_storage_path);
      if (dlErr || !data) return null;
      return {
        id: `${examId}-${r.student_id}`,
        examId,
        studentId: r.student_id,
        studentName: r.students?.name ?? "Öğrenci",
        fileName: r.file_name ?? "karne.pdf",
        blob: data,
      };
    })
  );
  return downloads.filter((r): r is KarnePdfRecord => r !== null);
}

export async function deleteKarnePdfsForExam(examId: string): Promise<void> {
  const supabase = createClient();
  const { data: records } = await supabase
    .from("karne_records")
    .select("pdf_storage_path")
    .eq("exam_id", examId)
    .not("pdf_storage_path", "is", null);
  const paths = (records ?? []).map((r) => r.pdf_storage_path as string).filter(Boolean);
  if (paths.length > 0) {
    await supabase.storage.from(KARNE_BUCKET).remove(paths);
  }
  await supabase.from("karne_records").update({ pdf_storage_path: null }).eq("exam_id", examId);
}

export async function downloadKarnesZip(examId: string, examName: string): Promise<number> {
  const records = await getKarnePdfsForExam(examId);
  if (records.length === 0) return 0;

  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const usedNames = new Set<string>();
  records.forEach((r) => {
    const safeName = r.studentName.trim().replace(/[\\/:*?"<>|]/g, "_") || `ogrenci-${r.studentId}`;
    let fileName = `${safeName}.pdf`;
    let n = 2;
    while (usedNames.has(fileName)) {
      fileName = `${safeName}-${n}.pdf`;
      n += 1;
    }
    usedNames.add(fileName);
    zip.file(fileName, r.blob);
  });

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlob(zipBlob, `${examName.replace(/\s+/g, "-")}-karneler.zip`);
  return records.length;
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
