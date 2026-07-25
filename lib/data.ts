import classesJson from "@/data/classes.json";
import studentsJson from "@/data/students.json";
import examsJson from "@/data/exams.json";
import examResultsJson from "@/data/exam-results.json";
import homeworksJson from "@/data/homeworks.json";
import type { ClassInfo, Exam, ExamResult, Homework, Student } from "./types";
import { DEFAULT_YEAR, getActiveYear } from "./academic-year";

export const staticExams = examsJson as Exam[];
export const staticResults = examResultsJson as ExamResult[];
export const staticHomeworks = homeworksJson as unknown as Homework[];

// Sınıflar ve öğrenciler: seed veri (data/*.json) + kullanıcının eklediği
// kayıtlar localStorage'da saklanır (yıldan bağımsız — kadro her yıl geçerli).
export const ROSTER_EVENT = "dershane-roster-changed";
const EXTRA_CLASSES_KEY = "dershane-extra-classes";
const EXTRA_STUDENTS_KEY = "dershane-extra-students";
const STUDENT_OVERRIDES_KEY = "dershane-student-overrides";
const CLASS_OVERRIDES_KEY = "dershane-class-overrides";
// Soft delete: kayıt silinmez, id -> silinme tarihi (ISO) eşlemesiyle
// işaretlenir. getStudents() bu id'leri normal sorgudan hariç tutar.
const DELETED_STUDENTS_KEY = "dershane-deleted-students";

function readExtra<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeExtra<T>(key: string, list: T[]) {
  window.localStorage.setItem(key, JSON.stringify(list));
  window.dispatchEvent(new Event(ROSTER_EVENT));
}

function readClassOverrides(): Record<number, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CLASS_OVERRIDES_KEY);
    return raw ? (JSON.parse(raw) as Record<number, string>) : {};
  } catch {
    return {};
  }
}

function writeClassOverrides(overrides: Record<number, string>) {
  window.localStorage.setItem(CLASS_OVERRIDES_KEY, JSON.stringify(overrides));
  window.dispatchEvent(new Event(ROSTER_EVENT));
}

export function getClasses(): ClassInfo[] {
  const overrides = readClassOverrides();
  const base = [...(classesJson as ClassInfo[]), ...readExtra<ClassInfo>(EXTRA_CLASSES_KEY)];
  return base.map((c) => (overrides[c.id] ? { ...c, name: overrides[c.id] } : c));
}

// Sınıf düzenleme: eklenen (extra) sınıfsa doğrudan güncellenir; seed sınıfsa
// yeni ad ayrı bir "override" kaydı olarak saklanır (bkz. updateStudent).
export function updateClass(id: number, name: string) {
  const extra = readExtra<ClassInfo>(EXTRA_CLASSES_KEY);
  const idx = extra.findIndex((c) => c.id === id);
  if (idx !== -1) {
    extra[idx] = { ...extra[idx], name };
    writeExtra(EXTRA_CLASSES_KEY, extra);
    return;
  }
  const overrides = readClassOverrides();
  overrides[id] = name;
  writeClassOverrides(overrides);
}

function readOverrides(): Record<number, Partial<Student>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STUDENT_OVERRIDES_KEY);
    return raw ? (JSON.parse(raw) as Record<number, Partial<Student>>) : {};
  } catch {
    return {};
  }
}

function writeOverrides(overrides: Record<number, Partial<Student>>) {
  window.localStorage.setItem(STUDENT_OVERRIDES_KEY, JSON.stringify(overrides));
  window.dispatchEvent(new Event(ROSTER_EVENT));
}

function readDeletedStudentMap(): Record<number, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DELETED_STUDENTS_KEY);
    return raw ? (JSON.parse(raw) as Record<number, string>) : {};
  } catch {
    return {};
  }
}

function writeDeletedStudentMap(map: Record<number, string>) {
  window.localStorage.setItem(DELETED_STUDENTS_KEY, JSON.stringify(map));
  window.dispatchEvent(new Event(ROSTER_EVENT));
}

export function getStudents(): Student[] {
  const overrides = readOverrides();
  const deleted = readDeletedStudentMap();
  const base = [...(studentsJson as Student[]), ...readExtra<Student>(EXTRA_STUDENTS_KEY)];
  return base
    .filter((s) => deleted[s.id] === undefined)
    .map((s) => (overrides[s.id] ? { ...s, ...overrides[s.id] } : s));
}

export function addClass(name: string): ClassInfo {
  const all = getClasses();
  const newId = all.length > 0 ? Math.max(...all.map((c) => c.id)) + 1 : 1;
  const cls: ClassInfo = { id: newId, name };
  writeExtra(EXTRA_CLASSES_KEY, [...readExtra<ClassInfo>(EXTRA_CLASSES_KEY), cls]);
  return cls;
}

export function addStudent(data: Omit<Student, "id">): Student {
  const all = getStudents();
  const newId = all.length > 0 ? Math.max(...all.map((s) => s.id)) + 1 : 1;
  const student: Student = { id: newId, ...data };
  writeExtra(EXTRA_STUDENTS_KEY, [...readExtra<Student>(EXTRA_STUDENTS_KEY), student]);
  return student;
}

// Öğrenci düzenleme: eklenen (extra) öğrenciyse doğrudan güncellenir; seed
// (data/students.json) öğrencisiyse değişiklikler ayrı bir "override" kaydı
// olarak saklanır ve getStudents() bunu seed veriyle birleştirir.
export function updateStudent(id: number, data: Partial<Omit<Student, "id">>) {
  const extra = readExtra<Student>(EXTRA_STUDENTS_KEY);
  const idx = extra.findIndex((s) => s.id === id);
  if (idx !== -1) {
    extra[idx] = { ...extra[idx], ...data };
    writeExtra(EXTRA_STUDENTS_KEY, extra);
    return;
  }
  const overrides = readOverrides();
  overrides[id] = { ...(overrides[id] ?? {}), ...data };
  writeOverrides(overrides);
}

// Öğrenci silme: kayıt gerçekten kaldırılmaz (yanlışlıkla silmeye karşı
// koruma) — id, silinme tarihiyle işaretlenir; getStudents() bunu her zaman
// dışarıda bırakır. Hem seed hem sonradan eklenen öğrenciler için geçerlidir.
export function deleteStudent(id: number) {
  const deleted = readDeletedStudentMap();
  if (deleted[id] === undefined) {
    writeDeletedStudentMap({ ...deleted, [id]: new Date().toISOString() });
  }
}

// Yüklenen denemeler her eğitim yılı için ayrı bir localStorage "kutusunda"
// saklanır — yıl değiştirildiğinde farklı bir kayıt seti görülür.
function storageKey(year: string): string {
  return `dershane-uploaded-exams-${year}`;
}

interface UploadedStore {
  exams: Exam[];
  results: ExamResult[];
}

function readStore(): UploadedStore {
  if (typeof window === "undefined") return { exams: [], results: [] };
  try {
    const raw = window.localStorage.getItem(storageKey(getActiveYear()));
    if (!raw) return { exams: [], results: [] };
    return JSON.parse(raw) as UploadedStore;
  } catch {
    return { exams: [], results: [] };
  }
}

export function saveUploadedExam(exam: Exam, results: ExamResult[]) {
  const store = readStore();
  store.exams.push(exam);
  store.results.push(...results);
  window.localStorage.setItem(storageKey(getActiveYear()), JSON.stringify(store));
}

function normalizeExam(exam: Exam & { classId?: number }): Exam {
  if (exam.classIds) return exam;
  return { ...exam, classIds: exam.classId !== undefined ? [exam.classId] : [] };
}

export function getAllExams(): Exam[] {
  const uploaded = readStore().exams;
  const seed = getActiveYear() === DEFAULT_YEAR ? staticExams : [];
  return [...uploaded, ...seed]
    .map(normalizeExam)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getExamById(id: number): Exam | undefined {
  return getAllExams().find((e) => e.id === id);
}

export function getResultsForExam(examId: number): ExamResult[] {
  const seed = getActiveYear() === DEFAULT_YEAR ? staticResults : [];
  return [...seed, ...readStore().results].filter((r) => r.examId === examId);
}

export function getResultsForStudent(studentId: number): ExamResult[] {
  const seed = getActiveYear() === DEFAULT_YEAR ? staticResults : [];
  return [...seed, ...readStore().results].filter((r) => r.studentId === studentId);
}

export function className(classId: number): string {
  return getClasses().find((c) => c.id === classId)?.name ?? "-";
}

export function classGrade(classId: number): number {
  const name = className(classId);
  return parseInt(name, 10) || 0;
}

export function examClassNames(exam: Exam): string {
  return exam.classIds.map(className).join(", ") || "-";
}

export function examGrades(exam: Exam): number[] {
  return [...new Set(exam.classIds.map(classGrade))];
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

export function totalNet(r: { turkce: number; matematik: number; sosyal: number; fen: number }): number {
  return Math.round((r.turkce + r.matematik + r.sosyal + r.fen) * 100) / 100;
}
