import { getActiveYear } from "./academic-year";

export interface KarneTopicRow {
  ders: string;
  konu: string;
  basari: number; // 0-100
}

export interface KarneRecord {
  id: number;
  examId: string;
  studentId: string;
  fileName: string;
  puan?: number;
  genelSira?: number;
  topics: KarneTopicRow[];
}

export const KARNE_EVENT = "dershane-karne-updated";

// Karneler her eğitim yılı için ayrı localStorage "kutusunda" tutulur —
// bkz. lib/data.ts / lib/written-exams.ts ile aynı desen.
function storageKey(year: string): string {
  return `dershane-karneler-${year}`;
}

export function getKarneRecords(): KarneRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(getActiveYear()));
    return raw ? (JSON.parse(raw) as KarneRecord[]) : [];
  } catch {
    return [];
  }
}

function saveAll(list: KarneRecord[]) {
  window.localStorage.setItem(storageKey(getActiveYear()), JSON.stringify(list));
  window.dispatchEvent(new Event(KARNE_EVENT));
}

export function addKarneRecords(records: Omit<KarneRecord, "id">[]): KarneRecord[] {
  const existing = getKarneRecords();
  let nextId = existing.length > 0 ? Math.max(...existing.map((k) => k.id)) + 1 : 1;
  const withIds = records.map((r) => ({ id: nextId++, ...r }));
  saveAll([...existing, ...withIds]);
  return withIds;
}

export function getKarneForStudentExam(examId: string, studentId: string): KarneRecord | undefined {
  return getKarneRecords().find((k) => k.examId === examId && k.studentId === studentId);
}

export function getKarnesForExam(examId: string): KarneRecord[] {
  return getKarneRecords().filter((k) => k.examId === examId);
}

export function getKarnesForStudent(studentId: string): KarneRecord[] {
  return getKarneRecords().filter((k) => k.studentId === studentId);
}

export function deleteKarnesForExam(examId: string) {
  saveAll(getKarneRecords().filter((k) => k.examId !== examId));
}
