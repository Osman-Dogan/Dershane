export interface DersSlot {
  id: number;
  classId: string;
  day: string;
  period: string; // lib/lesson-hours.ts LessonHour.id ile eşleşir
  name: string;
  teacherId?: string;
}

export const DERS_PROGRAMI_EVENT = "dershane-ders-programi-updated";
export const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

const KEY = "dershane-ders-programi";

export function getDersProgrami(): DersSlot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as DersSlot[]) : [];
  } catch {
    return [];
  }
}

function saveAll(list: DersSlot[]) {
  window.localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(DERS_PROGRAMI_EVENT));
}

export type DersSlotResult = { ok: true; slot: DersSlot } | { ok: false; reason: string };

// Aynı sınıfta aynı gün + aynı ders saatinde ikinci bir ders girilemez.
export function addDersSlot(input: Omit<DersSlot, "id">): DersSlotResult {
  const list = getDersProgrami();
  const conflict = list.some((s) => s.classId === input.classId && s.day === input.day && s.period === input.period);
  if (conflict) return { ok: false, reason: "Bu saatte bu sınıfta zaten bir ders var." };
  const id = list.length > 0 ? Math.max(...list.map((s) => s.id)) + 1 : 1;
  const slot: DersSlot = { id, ...input };
  saveAll([...list, slot]);
  return { ok: true, slot };
}

export function updateDersSlot(id: number, input: Omit<DersSlot, "id">): DersSlotResult {
  const list = getDersProgrami();
  const conflict = list.some((s) => s.id !== id && s.classId === input.classId && s.day === input.day && s.period === input.period);
  if (conflict) return { ok: false, reason: "Bu saatte bu sınıfta zaten bir ders var." };
  const slot: DersSlot = { id, ...input };
  saveAll(list.map((s) => (s.id === id ? slot : s)));
  return { ok: true, slot };
}

export function deleteDersSlot(id: number) {
  saveAll(getDersProgrami().filter((s) => s.id !== id));
}

export function getDersProgramiForClass(classId: string): DersSlot[] {
  return getDersProgrami().filter((s) => s.classId === classId);
}
