import { getActiveYear } from "./academic-year";

export interface GorusmeNotu {
  id: number;
  studentId: number;
  date: string; // ISO: 2026-07-12
  type: string; // "Veli Görüşmesi" | "Bireysel Görüşme" | "Telefon Görüşmesi" | "Diğer"
  text: string;
  createdBy?: number; // oluşturan kullanıcının (lib/teachers.ts) id'si
  createdByName: string; // görüntüleme için — kayıt silinse bile isim korunur
  deletedAt?: string; // soft delete: dolu ise silinmiş sayılır, kayıt kaldırılmaz
}

export const GORUSME_EVENT = "dershane-gorusme-notlari-updated";
export const GORUSME_TYPES = ["Veli Görüşmesi", "Bireysel Görüşme", "Telefon Görüşmesi", "Diğer"];

// Görüşme notları her eğitim yılı için ayrı localStorage "kutusunda" tutulur —
// bkz. lib/etut.ts / lib/homeworks.ts ile aynı desen.
function storageKey(year: string): string {
  return `dershane-gorusme-notlari-${year}`;
}

export function getGorusmeNotlari(): GorusmeNotu[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(getActiveYear()));
    return raw ? (JSON.parse(raw) as GorusmeNotu[]) : [];
  } catch {
    return [];
  }
}

function saveAll(list: GorusmeNotu[]) {
  window.localStorage.setItem(storageKey(getActiveYear()), JSON.stringify(list));
  window.dispatchEvent(new Event(GORUSME_EVENT));
}

export function getNotlarForStudent(studentId: number): GorusmeNotu[] {
  return getGorusmeNotlari()
    .filter((n) => n.studentId === studentId && !n.deletedAt)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function addGorusmeNotu(input: Omit<GorusmeNotu, "id">): GorusmeNotu {
  const list = getGorusmeNotlari();
  const id = list.length > 0 ? Math.max(...list.map((n) => n.id)) + 1 : 1;
  const note: GorusmeNotu = { id, ...input };
  saveAll([...list, note]);
  return note;
}

// Kayıt kaldırılmaz — deletedAt ile işaretlenir (yanlışlıkla silmeye karşı koruma).
export function deleteGorusmeNotu(id: number) {
  saveAll(getGorusmeNotlari().map((n) => (n.id === id ? { ...n, deletedAt: new Date().toISOString() } : n)));
}
