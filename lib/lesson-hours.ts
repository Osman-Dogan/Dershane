import { createClient } from "./supabase/client";
import { getSession } from "./session";

export interface LessonHour {
  id: string;
  label: string;
  start: string;
  end: string;
}

export const LESSON_HOURS_EVENT = "dershane-lesson-hours-updated";

const DEFAULT_HOURS: Omit<LessonHour, "id">[] = [
  { label: "1. Ders", start: "08:30", end: "09:20" },
  { label: "2. Ders", start: "09:30", end: "10:20" },
  { label: "3. Ders", start: "10:30", end: "11:20" },
  { label: "4. Ders", start: "11:30", end: "12:20" },
  { label: "5. Ders", start: "13:30", end: "14:20" },
  { label: "6. Ders", start: "14:30", end: "15:20" },
  { label: "7. Ders", start: "15:30", end: "16:20" },
];

interface LessonHourRow {
  id: string;
  label: string;
  start_time: string;
  end_time: string;
  sort_order: number;
}

function rowToHour(r: LessonHourRow): LessonHour {
  return { id: r.id, label: r.label, start: r.start_time?.slice(0, 5) ?? "", end: r.end_time?.slice(0, 5) ?? "" };
}

const HOUR_COLUMNS = "id, label, start_time, end_time, sort_order";

// Ders saatleri neredeyse hiç değişmez — TTL süresi içinde ve okul
// değişmediği sürece ağa gidilmez; kaydedince (LESSON_HOURS_EVENT) hemen
// geçersiz kılınır.
let hoursCache: { schoolId: string; data: LessonHour[]; fetchedAt: number } | null = null;
const HOURS_CACHE_TTL_MS = 30000;
if (typeof window !== "undefined") {
  window.addEventListener(LESSON_HOURS_EVENT, () => {
    hoursCache = null;
  });
}

export async function getLessonHours(): Promise<LessonHour[]> {
  const session = getSession();
  if (!session?.schoolId) return [];
  if (
    hoursCache &&
    hoursCache.schoolId === session.schoolId &&
    Date.now() - hoursCache.fetchedAt < HOURS_CACHE_TTL_MS
  ) {
    return hoursCache.data;
  }
  const supabase = createClient();
  const schoolId = session.schoolId;

  function remember(hours: LessonHour[]): LessonHour[] {
    hoursCache = { schoolId, data: hours, fetchedAt: Date.now() };
    return hours;
  }

  const { data, error } = await supabase
    .from("lesson_hours")
    .select(HOUR_COLUMNS)
    .eq("school_id", schoolId)
    .order("sort_order");
  if (error) return [];
  if (data && data.length > 0) return remember((data as LessonHourRow[]).map(rowToHour));

  // İlk kullanım: varsayılan ders saatleri bu okul için kalıcı hale getirilir.
  const { data: inserted, error: insErr } = await supabase
    .from("lesson_hours")
    .insert(
      DEFAULT_HOURS.map((h, i) => ({
        school_id: schoolId,
        label: h.label,
        start_time: h.start,
        end_time: h.end,
        sort_order: i,
      }))
    )
    .select(HOUR_COLUMNS);
  if (insErr || !inserted) {
    // Eşzamanlı bir başka istek zaten seed etmiş olabilir (unique_violation) — tekrar oku.
    const { data: retry } = await supabase
      .from("lesson_hours")
      .select(HOUR_COLUMNS)
      .eq("school_id", schoolId)
      .order("sort_order");
    return remember(retry ? (retry as LessonHourRow[]).map(rowToHour) : []);
  }
  return remember((inserted as LessonHourRow[]).sort((a, b) => a.sort_order - b.sort_order).map(rowToHour));
}

export async function saveLessonHours(hours: LessonHour[]): Promise<void> {
  const supabase = createClient();
  await Promise.all(
    hours.map((h) => supabase.from("lesson_hours").update({ start_time: h.start, end_time: h.end }).eq("id", h.id))
  );
  window.dispatchEvent(new Event(LESSON_HOURS_EVENT));
}
