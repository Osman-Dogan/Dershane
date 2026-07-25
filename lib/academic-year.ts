import { createClient } from "./supabase/client";

const ACTIVE_YEAR_KEY = "dershane-active-year";
const YEARS_LIST_KEY = "dershane-academic-years";
export const ACADEMIC_YEAR_EVENT = "dershane-academic-year-changed";

// Statik seed verileri (data/*.json) bu eğitim yılına ait kabul edilir;
// başka bir yıl aktifken bu veriler gösterilmez, her yıl kendi "kutusunda" tutulur.
export const DEFAULT_YEAR = "2025-2026";

export function getYears(): string[] {
  if (typeof window === "undefined") return [DEFAULT_YEAR];
  try {
    const raw = window.localStorage.getItem(YEARS_LIST_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(DEFAULT_YEAR)) list.unshift(DEFAULT_YEAR);
    return list;
  } catch {
    return [DEFAULT_YEAR];
  }
}

function saveYears(years: string[]) {
  window.localStorage.setItem(YEARS_LIST_KEY, JSON.stringify(years));
}

export function getActiveYear(): string {
  if (typeof window === "undefined") return DEFAULT_YEAR;
  return window.localStorage.getItem(ACTIVE_YEAR_KEY) || DEFAULT_YEAR;
}

export function setActiveYear(year: string) {
  window.localStorage.setItem(ACTIVE_YEAR_KEY, year);
  window.dispatchEvent(new Event(ACADEMIC_YEAR_EVENT));
}

export function addYear(year: string) {
  const years = getYears();
  if (!years.includes(year)) {
    years.push(year);
    years.sort();
    saveYears(years);
  }
  setActiveYear(year);
}

export function suggestNextYear(): string {
  const years = [...getYears()].sort();
  const last = years[years.length - 1] ?? DEFAULT_YEAR;
  const end = parseInt(last.split("-")[1], 10);
  return `${end}-${end + 1}`;
}

// Aktif eğitim yılı etiketinin (ör. "2025-2026") academic_years.id karşılığını
// döner — exams/homeworks/written_exams/etuts gibi tabloların FK'sı için.
export async function resolveActiveAcademicYearId(schoolId: string): Promise<string | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from("academic_years")
    .select("id")
    .eq("school_id", schoolId)
    .eq("label", getActiveYear())
    .single();
  return data?.id ?? null;
}
