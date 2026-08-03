import { createClient } from "./supabase/client";
import { getSession } from "./session";
import { resolveActiveAcademicYearId } from "./academic-year";
import type { KarneRecord } from "./karne";
import type { StudentAlan } from "./types";

// "{Gun}_{Ders}" -> görev metni. Gun ∈ DAYS, Ders ∈ ALAN_SABLONLARI[alan].
export type ProgramCells = Record<string, string>;

export interface CalismaProgrami {
  id: string;
  studentId: string;
  name: string;
  weekStart: string; // ISO: 2026-07-13 (haftanın pazartesisi)
  cells: ProgramCells;
  updatedAt: string;
}

export const CALISMA_PROGRAMI_EVENT = "dershane-calisma-programi-updated";

export const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

export const ALAN_SABLONLARI: Record<StudentAlan, string[]> = {
  "Sayısal": ["TYT Matematik", "TYT Fizik", "TYT Kimya", "TYT Biyoloji", "AYT Matematik", "AYT Kimya", "AYT Biyoloji", "AYT Fizik", "Geometri", "Türkçe"],
  "Eşit Ağırlık": ["TYT Matematik", "TYT Türkçe", "TYT Sosyal", "AYT Matematik", "AYT Edebiyat", "AYT Tarih", "AYT Coğrafya", "Geometri"],
  "Sözel": ["TYT Matematik", "TYT Türkçe", "TYT Sosyal", "AYT Edebiyat", "AYT Tarih-1", "AYT Coğrafya-1", "AYT Felsefe Grubu", "AYT Din Kültürü"],
};

export const SABIT_HATIRLATICI: Record<StudentAlan, string> = {
  "Sayısal": "TYT MAT SORUSU HER GÜN MUTLAKA ÇÖZELİM: Paragraf / Problem / Geometri",
  "Eşit Ağırlık": "TYT TÜRKÇE SORUSU HER GÜN MUTLAKA ÇÖZELİM: Paragraf / Dil Bilgisi",
  "Sözel": "TYT SOSYAL SORUSU HER GÜN MUTLAKA ÇÖZELİM: Tarih / Coğrafya / Vatandaşlık",
};

// Şablondaki ders adı ("TYT Matematik", "AYT Tarih-1" gibi) gerçek karne
// verisindeki serbest metin ders adlarıyla (ör. "Matematik", "T.C. İnkılap
// Tarihi") birebir eşleşmeyebilir — bu yüzden TYT/AYT öneki ve "-1" gibi
// sondaki eki atıp anahtar kelimeyle bulanık (substring) eşleştirme yapılır.
function dersAnahtari(templateLesson: string): string {
  return templateLesson
    .replace(/^(TYT|AYT)\s+/, "")
    .replace(/-\d+$/, "")
    .replace(/\s+Grubu$/, "")
    .toLocaleLowerCase("tr");
}

function dersEslesiyorMu(templateLesson: string, karneDers: string): boolean {
  const anahtar = dersAnahtari(templateLesson);
  const hedef = karneDers.toLocaleLowerCase("tr");
  if (hedef.includes(anahtar) || anahtar.includes(hedef)) return true;
  // Edebiyat/Türkçe ve Tarih/Coğrafya/Din/Felsefe için ek eş anlamlılar.
  const synonyms: Record<string, string[]> = {
    "edebiyat": ["edebiyat", "türkçe", "turkce"],
    "türkçe": ["türkçe", "turkce"],
    "din kültürü": ["din", "ahlak"],
    "felsefe": ["felsefe", "psikoloji", "sosyoloji", "mantık"],
    "sosyal": ["tarih", "coğrafya", "cografya", "vatandaşlık", "vatandaslik"],
  };
  const alternatives = synonyms[anahtar];
  return alternatives ? alternatives.some((s) => hedef.includes(s)) : false;
}

export interface DersDurumu {
  ders: string;
  avg: number | null; // ilgili derse ait tüm konuların ortalama başarısı (0-100)
  weakest: { konu: string; basari: number } | null;
}

// Öğrencinin karnelerinden (karne_topics), şablondaki her ders için ortalama
// başarı + en zayıf konuyu hesaplar. Hiç veri yoksa avg=null döner.
export function dersDurumlariHesapla(alan: StudentAlan, karneRecords: KarneRecord[]): DersDurumu[] {
  const dersler = ALAN_SABLONLARI[alan];
  return dersler.map((ders) => {
    const topics: { konu: string; basari: number }[] = [];
    for (const rec of karneRecords) {
      for (const t of rec.topics) {
        if (dersEslesiyorMu(ders, t.ders)) topics.push({ konu: t.konu, basari: t.basari });
      }
    }
    if (topics.length === 0) return { ders, avg: null, weakest: null };
    const avg = Math.round(topics.reduce((s, t) => s + t.basari, 0) / topics.length);
    const weakest = topics.reduce((min, t) => (t.basari < min.basari ? t : min), topics[0]);
    return { ders, avg, weakest };
  });
}

export function yogunlukAgirligi(avg: number | null): number {
  if (avg === null) return 2;
  if (avg < 45) return 3;
  if (avg < 70) return 2;
  return 1;
}

export function yogunlukGorevi(durum: DersDurumu): string {
  const etiket = durum.weakest ? `${durum.weakest.konu}: ` : "";
  if (durum.avg === null) return "2 Test + 1 Video";
  if (durum.avg < 45) return `${etiket}3 Test + 40 Soru + 2 Video`;
  if (durum.avg < 70) return `${etiket}2 Test + 1 Video`;
  return "1 Test (tekrar)";
}

interface CalismaProgramiRow {
  id: string;
  student_id: string;
  name: string;
  week_start: string;
  cells: ProgramCells;
  updated_at: string;
}

const PROGRAM_COLUMNS = "id, student_id, name, week_start, cells, updated_at";

function rowToProgram(r: CalismaProgramiRow): CalismaProgrami {
  return {
    id: r.id,
    studentId: r.student_id,
    name: r.name,
    weekStart: r.week_start,
    cells: r.cells ?? {},
    updatedAt: r.updated_at,
  };
}

// En eskiden en yeniye sıralı döner (mockup'taki savedPrograms konvansiyonu
// ile aynı) — çağıran taraf "en yeni üstte" göstermek isterse ters çevirir.
// Bir öğrenci için artık birden çok isimli program saklanabildiğinden
// (week_start artık tekil anahtar değil) sıralama updated_at'e göre yapılır.
export async function getProgramsForStudent(studentId: string): Promise<CalismaProgrami[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("ogrenci_calisma_programi")
    .select(PROGRAM_COLUMNS)
    .eq("student_id", studentId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: true });
  if (error || !data) return [];
  return (data as unknown as CalismaProgramiRow[]).map(rowToProgram);
}

export async function getLatestProgramForStudent(studentId: string): Promise<CalismaProgrami | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("ogrenci_calisma_programi")
    .select(PROGRAM_COLUMNS)
    .eq("student_id", studentId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return rowToProgram(data as unknown as CalismaProgramiRow);
}

// Yeni bir isimli program oluşturur — var olan kayıtlara dokunmaz.
export async function createProgram(input: {
  studentId: string;
  name: string;
  weekStart: string;
  cells: ProgramCells;
}): Promise<CalismaProgrami> {
  const session = getSession();
  if (!session?.schoolId) throw new Error("Okul bilgisi bulunamadı.");
  const supabase = createClient();
  const academicYearId = await resolveActiveAcademicYearId(session.schoolId);
  const { data, error } = await supabase
    .from("ogrenci_calisma_programi")
    .insert({
      school_id: session.schoolId,
      academic_year_id: academicYearId,
      student_id: input.studentId,
      name: input.name,
      week_start: input.weekStart,
      cells: input.cells,
    })
    .select(PROGRAM_COLUMNS)
    .single();
  if (error || !data) throw new Error(error?.message ?? "Program kaydedilemedi.");
  window.dispatchEvent(new Event(CALISMA_PROGRAMI_EVENT));
  return rowToProgram(data as unknown as CalismaProgramiRow);
}

// Var olan bir programın üzerine yazar (id ile) — ismi de değiştirilebilir.
export async function overwriteProgram(id: string, input: {
  name: string;
  weekStart: string;
  cells: ProgramCells;
}): Promise<CalismaProgrami> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("ogrenci_calisma_programi")
    .update({
      name: input.name,
      week_start: input.weekStart,
      cells: input.cells,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select(PROGRAM_COLUMNS)
    .single();
  if (error || !data) throw new Error(error?.message ?? "Program kaydedilemedi.");
  window.dispatchEvent(new Event(CALISMA_PROGRAMI_EVENT));
  return rowToProgram(data as unknown as CalismaProgramiRow);
}

// Kayıt kaldırılmaz — deletedAt ile işaretlenir (yanlışlıkla silmeye karşı koruma).
export async function deleteWeekProgram(id: string): Promise<void> {
  const supabase = createClient();
  await supabase.from("ogrenci_calisma_programi").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  window.dispatchEvent(new Event(CALISMA_PROGRAMI_EVENT));
}

