import { getActiveYear } from "./academic-year";
import type { Homework } from "./types";

export const HOMEWORK_EVENT = "dershane-homeworks-updated";

// Ödevler her eğitim yılı için ayrı localStorage "kutusunda" tutulur —
// bkz. lib/written-exams.ts ile aynı desen.
function storageKey(year: string): string {
  return `dershane-homeworks-${year}`;
}

export function getHomeworks(): Homework[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(getActiveYear()));
    return raw ? (JSON.parse(raw) as Homework[]) : [];
  } catch {
    return [];
  }
}

function saveAll(list: Homework[]) {
  window.localStorage.setItem(storageKey(getActiveYear()), JSON.stringify(list));
  window.dispatchEvent(new Event(HOMEWORK_EVENT));
}

export function addHomework(input: Omit<Homework, "id">): Homework {
  const list = getHomeworks();
  const id = list.length > 0 ? Math.max(...list.map((h) => h.id)) + 1 : 1;
  const hw: Homework = { id, ...input };
  saveAll([...list, hw]);
  return hw;
}

export function updateHomeworkProgress(id: number, progress: Record<string, boolean>) {
  saveAll(getHomeworks().map((h) => (h.id === id ? { ...h, progress } : h)));
}

export function deleteHomework(id: number) {
  saveAll(getHomeworks().filter((h) => h.id !== id));
}

// Bir öğrenciye atanmış ödevler — atama tipi (sınıf/öğrenci) fark etmeksizin
// progress kaydında o öğrencinin id'si varsa ona atanmış demektir.
export function getHomeworksForStudent(studentId: string): Homework[] {
  return getHomeworks().filter((h) => Object.prototype.hasOwnProperty.call(h.progress, studentId));
}
