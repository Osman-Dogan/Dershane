import { createClient } from "./supabase/client";
import { getSession } from "./session";

export const ACADEMIC_YEAR_EVENT = "dershane-academic-year-changed";

// Statik seed verileri (data/*.json) bu eğitim yılına ait kabul edilir;
// başka bir yıl aktifken bu veriler gösterilmez, her yıl kendi "kutusunda" tutulur.
export const DEFAULT_YEAR = "2025-2026";

// className()/classGrade() (lib/data.ts) ile aynı desen: getYears()/getActiveYear()
// birçok yerde senkron/render-içi okunuyor (ör. resolveActiveAcademicYearId),
// bu yüzden getYears() çağrıldıkça bu önbellek tazelenir.
let yearsCache: string[] = [DEFAULT_YEAR];
let activeYearCache: string = DEFAULT_YEAR;

// resolveActiveAcademicYearId() eskiden her çağrıda academic_years'a ayrı bir
// sorgu atıyordu — bu fonksiyon neredeyse her liste okumasından önce çağrıldığı
// için (bkz. aşağıdaki yorum) her sayfa yüklemesi 2 kat ağ gidiş-dönüşü yapıyordu.
// Bu önbellek, aktif yıl değişmediği sürece o ek sorguyu tamamen atlar.
let activeYearIdCache: { schoolId: string; year: string; id: string | null } | null = null;

export async function getYears(): Promise<string[]> {
  const session = getSession();
  if (!session?.schoolId) return yearsCache;
  const supabase = createClient();
  const { data, error } = await supabase
    .from("academic_years")
    .select("label, is_active")
    .eq("school_id", session.schoolId)
    .order("label");
  if (error || !data || data.length === 0) return yearsCache;
  yearsCache = data.map((d) => d.label as string);
  const active = data.find((d) => d.is_active);
  const nextActive = active ? (active.label as string) : yearsCache[yearsCache.length - 1];
  if (nextActive !== activeYearCache) activeYearIdCache = null;
  activeYearCache = nextActive;
  return yearsCache;
}

export function getActiveYear(): string {
  return activeYearCache;
}

export async function setActiveYear(year: string): Promise<void> {
  const session = getSession();
  if (!session?.schoolId) return;
  const supabase = createClient();
  await supabase.from("academic_years").update({ is_active: false }).eq("school_id", session.schoolId);
  await supabase
    .from("academic_years")
    .update({ is_active: true })
    .eq("school_id", session.schoolId)
    .eq("label", year);
  activeYearCache = year;
  activeYearIdCache = null;
  window.dispatchEvent(new Event(ACADEMIC_YEAR_EVENT));
}

export async function addYear(year: string): Promise<void> {
  const session = getSession();
  if (!session?.schoolId) return;
  const supabase = createClient();
  await supabase.from("academic_years").insert({ school_id: session.schoolId, label: year, is_active: false });
  yearsCache = [...new Set([...yearsCache, year])].sort();
  await setActiveYear(year);
}

export function suggestNextYear(): string {
  const years = [...yearsCache].sort();
  const last = years[years.length - 1] ?? DEFAULT_YEAR;
  const end = parseInt(last.split("-")[1], 10);
  return `${end}-${end + 1}`;
}

// Aktif eğitim yılı etiketinin (ör. "2025-2026") academic_years.id karşılığını
// döner — exams/homeworks/written_exams/etuts gibi tabloların FK'sı için.
export async function resolveActiveAcademicYearId(schoolId: string): Promise<string | null> {
  const year = getActiveYear();
  if (activeYearIdCache && activeYearIdCache.schoolId === schoolId && activeYearIdCache.year === year) {
    return activeYearIdCache.id;
  }
  const supabase = createClient();
  const { data } = await supabase
    .from("academic_years")
    .select("id")
    .eq("school_id", schoolId)
    .eq("label", year)
    .single();
  const id = data?.id ?? null;
  activeYearIdCache = { schoolId, year, id };
  return id;
}

// Oturumdaki okulun aktif eğitim yılının academic_years.id'si — yıl bazlı
// tüm liste okumaları (denemeler, yazılılar, ödevler, etütler, ders
// oturumları, devamsızlık, görüşme notları) bununla filtrelenir ki eski
// localStorage'daki "her yıl kendi kutusunda" izolasyonu korunsun.
export async function getActiveAcademicYearIdForSession(): Promise<string | null> {
  const session = getSession();
  if (!session?.schoolId) return null;
  return resolveActiveAcademicYearId(session.schoolId);
}
