import { createClient } from "./supabase/client";
import { getSession } from "./session";
import { getActiveAcademicYearIdForSession, resolveActiveAcademicYearId } from "./academic-year";

export interface GorusmeNotu {
  id: string;
  studentId: string;
  date: string; // ISO: 2026-07-12
  type: string; // "Veli Görüşmesi" | "Bireysel Görüşme" | "Telefon Görüşmesi" | "Diğer"
  text: string;
  createdBy?: string; // oluşturan kullanıcının (profiles.id) id'si
  createdByName: string; // görüntüleme için — kayıt silinse bile isim korunur
  deletedAt?: string; // soft delete: dolu ise silinmiş sayılır, kayıt kaldırılmaz
}

export const GORUSME_EVENT = "dershane-gorusme-notlari-updated";
export const GORUSME_TYPES = ["Veli Görüşmesi", "Bireysel Görüşme", "Telefon Görüşmesi", "Diğer"];

interface GorusmeNotuRow {
  id: string;
  student_id: string;
  date: string;
  type: string;
  text: string;
  created_by: string | null;
  created_by_name: string | null;
  deleted_at: string | null;
}

function rowToNote(r: GorusmeNotuRow): GorusmeNotu {
  return {
    id: r.id,
    studentId: r.student_id,
    date: r.date,
    type: r.type,
    text: r.text,
    createdBy: r.created_by ?? undefined,
    createdByName: r.created_by_name ?? "",
    deletedAt: r.deleted_at ?? undefined,
  };
}

const NOTE_COLUMNS = "id, student_id, date, type, text, created_by, created_by_name, deleted_at";

export async function getNotlarForStudent(studentId: string): Promise<GorusmeNotu[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("gorusme_notlari")
    .select(NOTE_COLUMNS)
    .eq("student_id", studentId)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as GorusmeNotuRow[]).map(rowToNote);
}

export async function addGorusmeNotu(input: Omit<GorusmeNotu, "id">): Promise<GorusmeNotu> {
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  const supabase = createClient();
  const academicYearId = await resolveActiveAcademicYearId(session.schoolId);
  const { data, error } = await supabase
    .from("gorusme_notlari")
    .insert({
      school_id: session.schoolId,
      academic_year_id: academicYearId,
      student_id: input.studentId,
      date: input.date,
      type: input.type,
      text: input.text,
      created_by: input.createdBy ?? null,
      created_by_name: input.createdByName,
    })
    .select(NOTE_COLUMNS)
    .single();
  if (error || !data) throw new Error(error?.message ?? "Görüşme notu kaydedilemedi.");
  window.dispatchEvent(new Event(GORUSME_EVENT));
  return rowToNote(data as unknown as GorusmeNotuRow);
}

// Kayıt kaldırılmaz — deletedAt ile işaretlenir (yanlışlıkla silmeye karşı koruma).
export async function deleteGorusmeNotu(id: string): Promise<void> {
  const supabase = createClient();
  await supabase.from("gorusme_notlari").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  window.dispatchEvent(new Event(GORUSME_EVENT));
}
