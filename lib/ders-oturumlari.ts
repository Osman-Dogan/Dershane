import { createClient } from "./supabase/client";
import { getSession } from "./session";
import { getActiveAcademicYearIdForSession, resolveActiveAcademicYearId } from "./academic-year";

// Bir ders saatinin "işlendi" kaydı — devamsızlık girilsin girilmesin,
// öğretmen Kaydet'e bastığında bir oturum oluşur (aynı slot+tarih için
// pop-up bir daha otomatik açılmasın diye bu kayıt referans alınır).
export interface DersOturumu {
  id: string;
  slotId: string; // lib/ders-programi.ts DersSlot.id
  date: string; // ISO: 2026-07-12
  classId: string;
  lesson: string;
  teacherId?: string;
  teacherName: string;
  topic?: string; // "Bugün işlenen konu" — zorunlu değil
  deletedAt?: string; // soft delete: dolu ise silinmiş sayılır, kayıt kaldırılmaz
}

export const DERS_OTURUMU_EVENT = "dershane-ders-oturumlari-updated";

interface DersOturumuRow {
  id: string;
  slot_id: string;
  date: string;
  class_id: string;
  lesson: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  topic: string | null;
  deleted_at: string | null;
}

function rowToOturum(r: DersOturumuRow): DersOturumu {
  return {
    id: r.id,
    slotId: r.slot_id,
    date: r.date,
    classId: r.class_id,
    lesson: r.lesson ?? "",
    teacherId: r.teacher_id ?? undefined,
    teacherName: r.teacher_name ?? "",
    topic: r.topic ?? undefined,
    deletedAt: r.deleted_at ?? undefined,
  };
}

const OTURUM_COLUMNS = "id, slot_id, date, class_id, lesson, teacher_id, teacher_name, topic, deleted_at";

export async function getDersOturumlari(): Promise<DersOturumu[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("ders_oturumlari")
    .select(OTURUM_COLUMNS)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null);
  if (error || !data) return [];
  return (data as unknown as DersOturumuRow[]).map(rowToOturum);
}

export async function oturumVarMi(slotId: string, date: string): Promise<boolean> {
  const supabase = createClient();
  const { count, error } = await supabase
    .from("ders_oturumlari")
    .select("id", { count: "exact", head: true })
    .eq("slot_id", slotId)
    .eq("date", date)
    .is("deleted_at", null);
  if (error) return false;
  return (count ?? 0) > 0;
}

export async function getOturumForSlot(slotId: string): Promise<DersOturumu[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("ders_oturumlari")
    .select(OTURUM_COLUMNS)
    .eq("slot_id", slotId)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as DersOturumuRow[]).map(rowToOturum);
}

export async function getOturumlarForClass(classId: string): Promise<DersOturumu[]> {
  const academicYearId = await getActiveAcademicYearIdForSession();
  if (!academicYearId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("ders_oturumlari")
    .select(OTURUM_COLUMNS)
    .eq("class_id", classId)
    .eq("academic_year_id", academicYearId)
    .is("deleted_at", null)
    .order("date", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as DersOturumuRow[]).map(rowToOturum);
}

export async function addDersOturumu(input: Omit<DersOturumu, "id">): Promise<DersOturumu> {
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  const supabase = createClient();
  const academicYearId = await resolveActiveAcademicYearId(session.schoolId);
  const { data, error } = await supabase
    .from("ders_oturumlari")
    .insert({
      school_id: session.schoolId,
      academic_year_id: academicYearId,
      slot_id: input.slotId,
      date: input.date,
      class_id: input.classId,
      lesson: input.lesson,
      teacher_id: input.teacherId || null,
      teacher_name: input.teacherName,
      topic: input.topic || null,
    })
    .select(OTURUM_COLUMNS)
    .single();
  if (error || !data) throw new Error(error?.message ?? "Ders oturumu kaydedilemedi.");
  window.dispatchEvent(new Event(DERS_OTURUMU_EVENT));
  return rowToOturum(data as unknown as DersOturumuRow);
}

// Kayıt kaldırılmaz — deletedAt ile işaretlenir (yanlışlıkla silmeye karşı koruma).
export async function deleteDersOturumu(id: string): Promise<void> {
  const supabase = createClient();
  await supabase.from("ders_oturumlari").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  window.dispatchEvent(new Event(DERS_OTURUMU_EVENT));
}
