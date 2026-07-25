import { getActiveYear } from "./academic-year";
import type { WrittenExam } from "./types";

export const WRITTEN_EXAMS_EVENT = "dershane-written-exams-updated";
const LESSONS_KEY = "dershane-written-lessons";

const DEFAULT_LESSONS = [
  "Matematik",
  "Fizik",
  "Kimya",
  "Biyoloji",
  "Türkçe",
  "Edebiyat",
  "Tarih",
  "Coğrafya",
  "İngilizce",
];

// Yazılı kayıtları her eğitim yılı için ayrı localStorage "kutusunda" tutulur,
// yüklenen denemelerle aynı desen (bkz. lib/data.ts, lib/academic-year.ts).
function storageKey(year: string): string {
  return `dershane-written-exams-${year}`;
}

export function getLessons(): string[] {
  if (typeof window === "undefined") return DEFAULT_LESSONS;
  try {
    const raw = window.localStorage.getItem(LESSONS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : DEFAULT_LESSONS;
  } catch {
    return DEFAULT_LESSONS;
  }
}

function saveLessons(lessons: string[]) {
  window.localStorage.setItem(LESSONS_KEY, JSON.stringify(lessons));
  window.dispatchEvent(new Event(WRITTEN_EXAMS_EVENT));
}

export function addLesson(name: string): string[] {
  const lessons = getLessons();
  if (!lessons.includes(name)) {
    lessons.push(name);
    saveLessons(lessons);
  }
  return lessons;
}

export function removeLesson(name: string): string[] {
  const lessons = getLessons().filter((l) => l !== name);
  saveLessons(lessons);
  return lessons;
}

export function getWrittenExams(): WrittenExam[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(getActiveYear()));
    return raw ? (JSON.parse(raw) as WrittenExam[]) : [];
  } catch {
    return [];
  }
}

function saveAll(list: WrittenExam[]) {
  window.localStorage.setItem(storageKey(getActiveYear()), JSON.stringify(list));
  window.dispatchEvent(new Event(WRITTEN_EXAMS_EVENT));
}

export function addWrittenExam(input: Omit<WrittenExam, "id">): WrittenExam {
  const list = getWrittenExams();
  const id = list.length > 0 ? Math.max(...list.map((w) => w.id)) + 1 : 1;
  const record: WrittenExam = { id, ...input };
  saveAll([...list, record]);
  return record;
}

export function updateWrittenExam(id: number, input: Omit<WrittenExam, "id">) {
  saveAll(getWrittenExams().map((w) => (w.id === id ? { id, ...input } : w)));
}

export function deleteWrittenExam(id: number) {
  saveAll(getWrittenExams().filter((w) => w.id !== id));
}

export function getWrittenExamsForStudent(studentId: string): WrittenExam[] {
  return getWrittenExams().filter((w) => w.studentId === studentId);
}

export function isLessonInUse(name: string): boolean {
  return getWrittenExams().some((w) => w.lesson === name);
}
