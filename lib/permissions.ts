import { createClient } from "./supabase/client";
import { getSession } from "./session";

// Okul içi roller. "admin" (SaaS sahibi, /admin paneli) bu sistemin dışındadır
// ve lib/session.ts'te ayrı bir değer olarak yaşar.
export type SchoolRole = "ogretmen" | "rehber" | "yonetici";

export type FeatureKey =
  | "panel"
  | "denemeler"
  | "denemeYukle"
  | "yazililar"
  | "odevler"
  | "etutler"
  | "dersProgrami"
  | "siniflar"
  | "ogrenciProfil"
  | "gorusmeNotlari"
  | "ogretmenler"
  | "ayarlar"
  | "yeniDonem";

// none: erişim yok · own: kendi kapsamı (görüntüle + düzenle)
// view: tüm okul salt-okunur · full: tüm okul görüntüle + düzenle
export type AccessLevel = "none" | "own" | "view" | "full";

export const ROLE_LABELS: Record<SchoolRole, string> = {
  ogretmen: "Öğretmen",
  rehber: "Rehber Öğretmen",
  yonetici: "Yönetici",
};

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  panel: "Genel Bakış",
  denemeler: "Denemeler",
  denemeYukle: "Deneme Sonucu Yükleme",
  yazililar: "Yazılılar",
  odevler: "Ödev Yönetimi",
  etutler: "Etütler",
  dersProgrami: "Ders Programı",
  siniflar: "Sınıflar",
  ogrenciProfil: "Öğrenci Profili",
  gorusmeNotlari: "Görüşme Notları",
  ogretmenler: "Öğretmenler",
  ayarlar: "Ayarlar",
  yeniDonem: "Yeni Dönem Başlatma",
};

export const ACCESS_LABELS: Record<AccessLevel, string> = {
  none: "Erişim Yok",
  own: "Kendi Kapsamı",
  view: "Görüntüleme (Tüm Okul)",
  full: "Tam Yetki",
};

export const ALL_FEATURES = Object.keys(FEATURE_LABELS) as FeatureKey[];

const ALL_FULL = Object.fromEntries(ALL_FEATURES.map((k) => [k, "full"])) as Record<
  FeatureKey,
  AccessLevel
>;

// Sadece UI'da (ör. "Yetkileri Düzenle" ekranında rol varsayılanını göstermek
// için) kullanılır — gerçek erişim kararı artık Postgres'teki
// role_default_access() SQL fonksiyonu ile veriliyor (supabase/migrations/0004).
// Bu iki tanım birbirine eş olmalı.
export const ROLE_DEFAULTS: Record<SchoolRole, Record<FeatureKey, AccessLevel>> = {
  ogretmen: {
    panel: "own",
    denemeler: "own",
    denemeYukle: "none",
    yazililar: "own",
    odevler: "own",
    etutler: "own",
    dersProgrami: "own",
    siniflar: "own",
    ogrenciProfil: "own",
    gorusmeNotlari: "own",
    ogretmenler: "none",
    ayarlar: "none",
    yeniDonem: "none",
  },
  rehber: {
    panel: "view",
    denemeler: "view",
    denemeYukle: "full",
    yazililar: "view",
    odevler: "view",
    etutler: "view",
    // Rehber, kendisine atanan derslerde diğer öğretmenler gibi ders
    // başlatıp devamsızlık girebilmeli (bkz. components/panel/
    // DersBaslangicPaneli.tsx) — "own" bunu okul-geneli görüntülemeyi
    // (rehberin zaten sahip olduğu) kendi dersleriyle sınırlayacağından,
    // "full" seçildi: hem tam görüntüleme hem de kendi dersi için yazma.
    dersProgrami: "full",
    siniflar: "view",
    ogrenciProfil: "view",
    gorusmeNotlari: "full",
    ogretmenler: "view",
    ayarlar: "none",
    yeniDonem: "none",
  },
  yonetici: ALL_FULL,
};

// Sayfa geçişlerinde her seferinde RPC'ye gidip görünmez ama algılanabilir bir
// gecikme (ve dolayısıyla usePageAccess tarafında kısa bir boş/flash an)
// yaratmamak için, getClasses()/getStudents() (lib/data.ts) ile aynı TTL
// önbellek desenini burada da uyguluyoruz. Oturum (userId) değişmediği ve TTL
// dolmadığı sürece ağa hiç gidilmez; getCachedAccess senkron okunabildiği için
// usePageAccess ilk render'da bile (varsa) önbellekten "ready: true" başlayabilir.
const ACCESS_CACHE_TTL_MS = 30000;
interface AccessCacheEntry {
  userId: string | null;
  fetchedAt: number;
  level: AccessLevel;
}
const accessCache = new Map<FeatureKey, AccessCacheEntry>();

interface ScopeCacheEntry<T> {
  userId: string | null;
  fetchedAt: number;
  data: T;
}
let scopedClassIdsCache: ScopeCacheEntry<string[]> | null = null;
let scopedStudentIdsCache: ScopeCacheEntry<Set<string>> | null = null;

function isScopeFresh<T>(entry: ScopeCacheEntry<T> | null, userId: string | null): boolean {
  return entry !== null && entry.userId === userId && Date.now() - entry.fetchedAt < ACCESS_CACHE_TTL_MS;
}

if (typeof window !== "undefined") {
  window.addEventListener("dershane-roster-changed", () => {
    accessCache.clear();
    scopedClassIdsCache = null;
    scopedStudentIdsCache = null;
  });
}

// Herhangi bir ağ isteği beklemeden, varsa önbellekteki değeri senkron döndürür.
// usePageAccess'in lazy state initializer'ı bunu ilk render'da kullanır.
export function getCachedAccess(feature: FeatureKey): AccessLevel | null {
  const userId = getSession()?.userId ?? null;
  const entry = accessCache.get(feature);
  if (entry && entry.userId === userId && Date.now() - entry.fetchedAt < ACCESS_CACHE_TTL_MS) {
    return entry.level;
  }
  return null;
}

export function getCachedScopedClassIds(): string[] | null {
  const userId = getSession()?.userId ?? null;
  return isScopeFresh(scopedClassIdsCache, userId) ? scopedClassIdsCache!.data : null;
}

export function getCachedScopedStudentIds(): Set<string> | null {
  const userId = getSession()?.userId ?? null;
  return isScopeFresh(scopedStudentIdsCache, userId) ? scopedStudentIdsCache!.data : null;
}

// Geçerli oturumun bir özelliğe erişim seviyesi. Postgres'teki get_access()
// RPC'sini çağırır (auth.uid() üzerinden) — bu, RLS politikalarının
// kullandığı AYNI mantık, tek bir yerde tanımlı.
export async function getAccess(feature: FeatureKey): Promise<AccessLevel> {
  const userId = getSession()?.userId ?? null;
  const cached = getCachedAccess(feature);
  if (cached !== null) return cached;
  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_access", { p_feature: feature });
  if (error || !data) return "none";
  accessCache.set(feature, { userId, fetchedAt: Date.now(), level: data as AccessLevel });
  return data as AccessLevel;
}

export function canEdit(level: AccessLevel): boolean {
  return level === "own" || level === "full";
}

// Öğretmenin "kendi" sınıfları/öğrencileri — Postgres'teki scoped_class_ids()/
// scoped_student_ids() RPC'lerinin (teacher_classes ∪ ders_programi.teacher_id) karşılığı.
export async function getScopedClassIds(): Promise<string[]> {
  const userId = getSession()?.userId ?? null;
  if (isScopeFresh(scopedClassIdsCache, userId)) return scopedClassIdsCache!.data;
  const supabase = createClient();
  const { data, error } = await supabase.rpc("scoped_class_ids");
  if (error || !data) return scopedClassIdsCache?.data ?? [];
  scopedClassIdsCache = { userId, fetchedAt: Date.now(), data: data as string[] };
  return scopedClassIdsCache.data;
}

export async function getScopedStudentIds(): Promise<Set<string>> {
  const userId = getSession()?.userId ?? null;
  if (isScopeFresh(scopedStudentIdsCache, userId)) return scopedStudentIdsCache!.data;
  const supabase = createClient();
  const { data, error } = await supabase.rpc("scoped_student_ids");
  if (error || !data) return scopedStudentIdsCache?.data ?? new Set();
  scopedStudentIdsCache = { userId, fetchedAt: Date.now(), data: new Set(data as string[]) };
  return scopedStudentIdsCache.data;
}

// createdBy alanı olmayan eski (legacy) kayıtlar için: kaydın öğretmene
// ait sayılıp sayılmayacağına branş eşleşmesi gibi bir sezgiyle karar
// verilir; çağıran taraf legacyMatch'i hesaplayıp geçirir.
export function isOwnRecord(
  userId: string,
  createdBy: string | undefined,
  legacyMatch: boolean
): boolean {
  if (createdBy !== undefined) return createdBy === userId;
  return legacyMatch;
}

// Karışması kolay karakterler (0/O, 1/l/I) alfabeye alınmadı.
const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generatePassword(): string {
  let out = "";
  for (let i = 0; i < 8; i++) {
    out += PASSWORD_ALPHABET[Math.floor(Math.random() * PASSWORD_ALPHABET.length)];
  }
  return out;
}
