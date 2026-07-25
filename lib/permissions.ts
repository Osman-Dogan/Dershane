import type { Session } from "./session";
import { getTeachers, type Teacher } from "./teachers";
import { getDersProgrami } from "./ders-programi";
import { getStudents } from "./data";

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

export const ROLE_DEFAULTS: Record<SchoolRole, Record<FeatureKey, AccessLevel>> = {
  ogretmen: {
    panel: "own",
    denemeler: "own",
    denemeYukle: "own",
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
    denemeYukle: "none",
    yazililar: "view",
    odevler: "view",
    etutler: "view",
    dersProgrami: "view",
    siniflar: "view",
    ogrenciProfil: "view",
    gorusmeNotlari: "full",
    ogretmenler: "view",
    ayarlar: "none",
    yeniDonem: "none",
  },
  yonetici: ALL_FULL,
};

function findUser(userId: number): Teacher | undefined {
  return getTeachers().find((t) => t.id === userId);
}

export function getAccess(session: Session | null, feature: FeatureKey): AccessLevel {
  if (!session) return "none";
  // SaaS sahibi (/admin hesabı) panelde gezinirse tam yetkili sayılır.
  if (session.role === "admin") return "full";
  // Abone girişi (userId yok): okul sahibi = yönetici, tam yetki.
  if (session.userId === undefined) {
    return session.role === "yonetici" ? "full" : "none";
  }
  const user = findUser(session.userId);
  if (!user) return "none"; // kullanıcı silinmiş — oturum artık geçersiz
  const role: SchoolRole = user.role ?? "ogretmen";
  return user.overrides?.[feature] ?? ROLE_DEFAULTS[role][feature];
}

export function canEdit(level: AccessLevel): boolean {
  return level === "own" || level === "full";
}

// Öğretmenin "kendi" sınıfları: atanmış sınıflar + ders programında ona
// tanımlı slotların sınıfları.
export function getScopedClassIds(userId: number): number[] {
  const user = findUser(userId);
  const fromAssign = user?.classIds ?? [];
  const fromSchedule = getDersProgrami()
    .filter((s) => s.teacherId === userId)
    .map((s) => s.classId);
  return [...new Set([...fromAssign, ...fromSchedule])];
}

export function getScopedStudentIds(userId: number): Set<number> {
  const classIds = new Set(getScopedClassIds(userId));
  return new Set(getStudents().filter((s) => classIds.has(s.classId)).map((s) => s.id));
}

// createdBy alanı olmayan eski (legacy) kayıtlar için: kaydın öğretmene
// ait sayılıp sayılmayacağına branş eşleşmesi gibi bir sezgiyle karar
// verilir; çağıran taraf legacyMatch'i hesaplayıp geçirir.
export function isOwnRecord(
  userId: number,
  createdBy: number | undefined,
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
