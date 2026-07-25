import { getActiveYear } from "./academic-year";

// Sadece devamsız (gelmedi) işaretlenen öğrenciler için kayıt oluşturulur —
// gelen öğrenciler için ayrıca bir "geldi" kaydı tutulmaz (istisna bazlı
// yoklama, mevcut sistemlerin genel yaklaşımı).
export interface DevamsizlikKaydi {
  id: number;
  oturumId: number; // lib/ders-oturumlari.ts DersOturumu.id
  slotId: number;
  date: string; // ISO: 2026-07-12
  classId: number;
  lesson: string;
  studentId: number;
  studentName: string;
  teacherId?: number;
  teacherName: string;
  deletedAt?: string; // soft delete: dolu ise silinmiş sayılır, kayıt kaldırılmaz
}

export const DEVAMSIZLIK_EVENT = "dershane-devamsizlik-updated";

function storageKey(year: string): string {
  return `dershane-devamsizlik-${year}`;
}

export function getDevamsizlikKayitlari(): DevamsizlikKaydi[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(getActiveYear()));
    return raw ? (JSON.parse(raw) as DevamsizlikKaydi[]) : [];
  } catch {
    return [];
  }
}

function saveAll(list: DevamsizlikKaydi[]) {
  window.localStorage.setItem(storageKey(getActiveYear()), JSON.stringify(list));
  window.dispatchEvent(new Event(DEVAMSIZLIK_EVENT));
}

export function getDevamsizlikForStudent(studentId: number): DevamsizlikKaydi[] {
  return getDevamsizlikKayitlari()
    .filter((d) => d.studentId === studentId && !d.deletedAt)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getDevamsizlikForClass(classId: number): DevamsizlikKaydi[] {
  return getDevamsizlikKayitlari()
    .filter((d) => d.classId === classId && !d.deletedAt)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function addDevamsizlikKayitlari(inputs: Omit<DevamsizlikKaydi, "id">[]): DevamsizlikKaydi[] {
  if (inputs.length === 0) return [];
  const list = getDevamsizlikKayitlari();
  let nextId = list.length > 0 ? Math.max(...list.map((d) => d.id)) + 1 : 1;
  const eklenen = inputs.map((input) => ({ id: nextId++, ...input }));
  saveAll([...list, ...eklenen]);
  return eklenen;
}

// Kayıt kaldırılmaz — deletedAt ile işaretlenir (yanlışlıkla silmeye karşı koruma).
export function deleteDevamsizlikKaydi(id: number) {
  saveAll(getDevamsizlikKayitlari().map((d) => (d.id === id ? { ...d, deletedAt: new Date().toISOString() } : d)));
}
