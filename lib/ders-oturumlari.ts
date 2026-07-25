import { getActiveYear } from "./academic-year";

// Bir ders saatinin "işlendi" kaydı — devamsızlık girilsin girilmesin,
// öğretmen Kaydet'e bastığında bir oturum oluşur (aynı slot+tarih için
// pop-up bir daha otomatik açılmasın diye bu kayıt referans alınır).
export interface DersOturumu {
  id: number;
  slotId: number; // lib/ders-programi.ts DersSlot.id
  date: string; // ISO: 2026-07-12
  classId: string;
  lesson: string;
  teacherId?: string;
  teacherName: string;
  topic?: string; // "Bugün işlenen konu" — zorunlu değil
  deletedAt?: string; // soft delete: dolu ise silinmiş sayılır, kayıt kaldırılmaz
}

export const DERS_OTURUMU_EVENT = "dershane-ders-oturumlari-updated";

function storageKey(year: string): string {
  return `dershane-ders-oturumlari-${year}`;
}

export function getDersOturumlari(): DersOturumu[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(getActiveYear()));
    return raw ? (JSON.parse(raw) as DersOturumu[]) : [];
  } catch {
    return [];
  }
}

function saveAll(list: DersOturumu[]) {
  window.localStorage.setItem(storageKey(getActiveYear()), JSON.stringify(list));
  window.dispatchEvent(new Event(DERS_OTURUMU_EVENT));
}

export function oturumVarMi(slotId: number, date: string): boolean {
  return getDersOturumlari().some((o) => o.slotId === slotId && o.date === date && !o.deletedAt);
}

export function getOturumForSlot(slotId: number): DersOturumu[] {
  return getDersOturumlari()
    .filter((o) => o.slotId === slotId && !o.deletedAt)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getOturumlarForClass(classId: string): DersOturumu[] {
  return getDersOturumlari()
    .filter((o) => o.classId === classId && !o.deletedAt)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function addDersOturumu(input: Omit<DersOturumu, "id">): DersOturumu {
  const list = getDersOturumlari();
  const id = list.length > 0 ? Math.max(...list.map((o) => o.id)) + 1 : 1;
  const oturum: DersOturumu = { id, ...input };
  saveAll([...list, oturum]);
  return oturum;
}

// Kayıt kaldırılmaz — deletedAt ile işaretlenir (yanlışlıkla silmeye karşı koruma).
export function deleteDersOturumu(id: number) {
  saveAll(getDersOturumlari().map((o) => (o.id === id ? { ...o, deletedAt: new Date().toISOString() } : o)));
}
