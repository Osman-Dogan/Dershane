import { createClient } from "./supabase/client";
import { getSession } from "./session";

export interface DersSlot {
  id: string;
  classId: string;
  day: string;
  period: string; // lib/lesson-hours.ts LessonHour.id ile eşleşir
  name: string;
  teacherId?: string;
}

export const DERS_PROGRAMI_EVENT = "dershane-ders-programi-updated";
export const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

interface DersProgramiRow {
  id: string;
  class_id: string;
  day: string;
  period_id: string;
  lesson_name: string | null;
  teacher_id: string | null;
}

function rowToSlot(r: DersProgramiRow): DersSlot {
  return {
    id: r.id,
    classId: r.class_id,
    day: r.day,
    period: r.period_id,
    name: r.lesson_name ?? "",
    teacherId: r.teacher_id ?? undefined,
  };
}

const SLOT_COLUMNS = "id, class_id, day, period_id, lesson_name, teacher_id";

export async function getDersProgrami(): Promise<DersSlot[]> {
  const supabase = createClient();
  const { data, error } = await supabase.from("ders_programi").select(SLOT_COLUMNS).is("deleted_at", null);
  if (error || !data) return [];
  return (data as unknown as DersProgramiRow[]).map(rowToSlot);
}

export type DersSlotResult = { ok: true; slot: DersSlot } | { ok: false; reason: string };

// Aynı sınıfta aynı gün + aynı ders saatinde ikinci bir ders girilemez
// (uq_ders_programi_slot unique index — çakışma 23505 hatasıyla yakalanır).
export async function addDersSlot(input: Omit<DersSlot, "id">): Promise<DersSlotResult> {
  const session = getSession();
  if (!session?.schoolId) return { ok: false, reason: "Okul bilgisi bulunamadı." };
  const supabase = createClient();
  const { data, error } = await supabase
    .from("ders_programi")
    .insert({
      school_id: session.schoolId,
      class_id: input.classId,
      day: input.day,
      period_id: input.period,
      lesson_name: input.name,
      teacher_id: input.teacherId || null,
    })
    .select(SLOT_COLUMNS)
    .single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, reason: "Bu saatte bu sınıfta zaten bir ders var." };
    return { ok: false, reason: error?.message ?? "Ders kaydedilemedi." };
  }
  window.dispatchEvent(new Event(DERS_PROGRAMI_EVENT));
  return { ok: true, slot: rowToSlot(data as unknown as DersProgramiRow) };
}

export async function updateDersSlot(id: string, input: Omit<DersSlot, "id">): Promise<DersSlotResult> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("ders_programi")
    .update({
      class_id: input.classId,
      day: input.day,
      period_id: input.period,
      lesson_name: input.name,
      teacher_id: input.teacherId || null,
    })
    .eq("id", id)
    .select(SLOT_COLUMNS)
    .single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, reason: "Bu saatte bu sınıfta zaten bir ders var." };
    return { ok: false, reason: error?.message ?? "Ders güncellenemedi." };
  }
  window.dispatchEvent(new Event(DERS_PROGRAMI_EVENT));
  return { ok: true, slot: rowToSlot(data as unknown as DersProgramiRow) };
}

// Ders slotu silme: kayıt gerçekten kaldırılmaz — deleted_at damgalanır.
export async function deleteDersSlot(id: string): Promise<void> {
  const supabase = createClient();
  await supabase.from("ders_programi").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  window.dispatchEvent(new Event(DERS_PROGRAMI_EVENT));
}

export async function getDersProgramiForClass(classId: string): Promise<DersSlot[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("ders_programi")
    .select(SLOT_COLUMNS)
    .eq("class_id", classId)
    .is("deleted_at", null);
  if (error || !data) return [];
  return (data as unknown as DersProgramiRow[]).map(rowToSlot);
}
