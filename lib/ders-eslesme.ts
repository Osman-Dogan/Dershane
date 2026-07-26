import { DAYS, getDersProgrami, type DersSlot } from "./ders-programi";
import { getLessonHours } from "./lesson-hours";
import { className } from "./data";

export interface AktifDers {
  slot: DersSlot;
  date: string; // bugünün tarihi, ISO
  gun: string;
  baslangic: string;
  bitis: string;
  className: string;
}

function bugununGunAdi(): string | null {
  const jsDay = new Date().getDay(); // 0=Pazar .. 6=Cumartesi
  const idx = jsDay - 1; // Pazartesi(1) -> 0
  if (idx < 0 || idx >= DAYS.length) return null; // Pazar: ders programında gün yok
  return DAYS[idx];
}

function suAnkiSaat(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function bugununTarihi(): string {
  return new Date().toISOString().split("T")[0];
}

async function dersleriBugunIcinCoz(teacherId: string): Promise<AktifDers[]> {
  const gun = bugununGunAdi();
  if (!gun) return [];
  const [hours, slots] = await Promise.all([getLessonHours(), getDersProgrami()]);
  const date = bugununTarihi();
  return slots
    .filter((s) => s.teacherId === teacherId && s.day === gun)
    .map((s) => {
      const period = hours.find((h) => h.id === s.period);
      if (!period) return null;
      return { slot: s, date, gun, baslangic: period.start, bitis: period.end, className: className(s.classId) };
    })
    .filter((x): x is AktifDers => x !== null);
}

// Öğretmenin şu an devam eden ders(ler)i — pop-up'ın otomatik/manuel tetiklenmesi için.
export async function ogretmeninSuAnkiDersleri(teacherId: string): Promise<AktifDers[]> {
  const saat = suAnkiSaat();
  const dersler = await dersleriBugunIcinCoz(teacherId);
  return dersler.filter((d) => saat >= d.baslangic && saat <= d.bitis);
}

// Öğretmenin bugünkü tüm dersleri (saat sırasına göre) — Genel Bakış'taki
// pasif hatırlatma kartı için.
export async function ogretmeninBugunkuDersleri(teacherId: string): Promise<AktifDers[]> {
  const dersler = await dersleriBugunIcinCoz(teacherId);
  return dersler.sort((a, b) => a.baslangic.localeCompare(b.baslangic));
}

// Öğretmen pop-up'ı devamsızlık girmeden "Kapat" ile kapatırsa, o ders için
// pop-up aynı gün bir daha otomatik açılmasın diye bu bayrak kullanılır.
// (Kalıcı bir "kayıt" değildir — sadece bugüne özel bastırma; DersOturumu
// asıl "girildi mi" kontrolüdür.)
function dismissKey(teacherId: string, date: string): string {
  return `dershane-ders-popup-dismissed-${teacherId}-${date}`;
}

export function popupBugunKapatildiMi(teacherId: string, slotId: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(dismissKey(teacherId, bugununTarihi()));
    const ids: string[] = raw ? JSON.parse(raw) : [];
    return ids.includes(slotId);
  } catch {
    return false;
  }
}

export function popupBugunKapat(teacherId: string, slotId: string) {
  const key = dismissKey(teacherId, bugununTarihi());
  const raw = window.localStorage.getItem(key);
  const ids: string[] = raw ? JSON.parse(raw) : [];
  if (!ids.includes(slotId)) {
    window.localStorage.setItem(key, JSON.stringify([...ids, slotId]));
  }
}
