export interface LessonHour {
  id: string;
  label: string;
  start: string;
  end: string;
}

export const LESSON_HOURS_EVENT = "dershane-lesson-hours-updated";
const KEY = "dershane-lesson-hours";

const DEFAULT_HOURS: LessonHour[] = [
  { id: "1", label: "1. Ders", start: "08:30", end: "09:20" },
  { id: "2", label: "2. Ders", start: "09:30", end: "10:20" },
  { id: "3", label: "3. Ders", start: "10:30", end: "11:20" },
  { id: "4", label: "4. Ders", start: "11:30", end: "12:20" },
  { id: "5", label: "5. Ders", start: "13:30", end: "14:20" },
  { id: "6", label: "6. Ders", start: "14:30", end: "15:20" },
  { id: "7", label: "7. Ders", start: "15:30", end: "16:20" },
];

export function getLessonHours(): LessonHour[] {
  if (typeof window === "undefined") return DEFAULT_HOURS;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as LessonHour[]) : DEFAULT_HOURS;
  } catch {
    return DEFAULT_HOURS;
  }
}

export function saveLessonHours(hours: LessonHour[]) {
  window.localStorage.setItem(KEY, JSON.stringify(hours));
  window.dispatchEvent(new Event(LESSON_HOURS_EVENT));
}
