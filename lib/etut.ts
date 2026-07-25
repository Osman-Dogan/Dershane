import { getActiveYear } from "./academic-year";

export type EtutStatus = "planlandi" | "yapildi" | "iptal" | "ertelendi";
export type EtutAssignType = "classes" | "students";

export interface Etut {
  id: number;
  date: string; // ISO: 2026-07-12
  start: string; // "14:00"
  end: string; // "15:30"
  teacherId: number;
  lesson: string;
  topic: string;
  assignType: EtutAssignType;
  classIds: number[];
  studentIds: number[];
  status: EtutStatus;
  note?: string;
}

export const ETUT_EVENT = "dershane-etut-updated";

// Etütler her eğitim yılı için ayrı localStorage "kutusunda" tutulur —
// bkz. lib/written-exams.ts ile aynı desen.
function storageKey(year: string): string {
  return `dershane-etutler-${year}`;
}

export function getEtutler(): Etut[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(getActiveYear()));
    return raw ? (JSON.parse(raw) as Etut[]) : [];
  } catch {
    return [];
  }
}

function saveAll(list: Etut[]) {
  window.localStorage.setItem(storageKey(getActiveYear()), JSON.stringify(list));
  window.dispatchEvent(new Event(ETUT_EVENT));
}

export function addEtut(input: Omit<Etut, "id">): Etut {
  const list = getEtutler();
  const id = list.length > 0 ? Math.max(...list.map((e) => e.id)) + 1 : 1;
  const record: Etut = { id, ...input };
  saveAll([...list, record]);
  return record;
}

export function updateEtutStatus(id: number, status: EtutStatus) {
  saveAll(getEtutler().map((e) => (e.id === id ? { ...e, status } : e)));
}

export function deleteEtut(id: number) {
  saveAll(getEtutler().filter((e) => e.id !== id));
}

export function getEtutlerForStudent(studentId: number, studentClassId: number): Etut[] {
  return getEtutler().filter(
    (e) => e.studentIds.includes(studentId) || e.classIds.includes(studentClassId)
  );
}
