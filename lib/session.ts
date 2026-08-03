import type { SchoolRole } from "./permissions";
import { createClient } from "./supabase/client";

export type AccountType = "dershane" | "bireysel_kocluk";

export interface Session {
  email: string;
  name: string;
  // Okul rolleri + SaaS sahibi ("admin", /admin paneline gider) + öğrenci
  // ("ogrenci", /ogrenci-panel'e gider — profiles'ta hiç satırı yoktur).
  role: SchoolRole | "admin" | "ogrenci";
  // profiles.id ya da öğrenci için auth.uid() (= students.auth_user_id).
  userId: string;
  // super_admin için null (hiçbir okula bağlı değil).
  schoolId: string | null;
  // Sadece role==="ogrenci" iken dolu — students.id (RLS/lib fonksiyonlarının
  // beklediği student_id bu, userId/auth.uid() değil).
  studentId: string | null;
  // schools.account_type — "bireysel_kocluk" ise Sidebar/Sınıflar/Ders
  // Programı/Ders Başlangıç pop-up'ı birebir koçluğa uyarlanmış görünür
  // (bkz. lib/permissions.ts'teki not, bu tamamen görsel bir ayrım).
  accountType: AccountType;
}

// getSession() geriye dönük uyumluluk için senkron kalmalı (20+ çağrı
// noktası), bu yüzden async Supabase kontrolü bir modül-seviyesi önbelleğe
// alınır; AuthGuard bu önbelleği ilk yüklemede doldurur.
let sessionCache: Session | null = null;
let sessionResolved = false;

async function fetchProfileSession(): Promise<Session | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, role, school_id, schools(account_type)")
    .eq("id", user.id)
    .is("deleted_at", null)
    .single();
  if (profile) {
    return {
      email: user.email ?? "",
      name: profile.name,
      role: profile.role === "super_admin" ? "admin" : (profile.role as SchoolRole),
      userId: user.id,
      schoolId: profile.school_id,
      studentId: null,
      accountType: extractAccountType(profile.schools),
    };
  }

  // Personel profili yoksa öğrenci hesabı olabilir (bkz. supabase/migrations/0016).
  const { data: student } = await supabase
    .from("students")
    .select("id, name, school_id, schools(account_type)")
    .eq("auth_user_id", user.id)
    .is("deleted_at", null)
    .single();
  if (!student) return null;

  return {
    email: user.email ?? "",
    name: student.name,
    role: "ogrenci",
    userId: user.id,
    schoolId: student.school_id,
    studentId: student.id,
    accountType: extractAccountType(student.schools),
  };
}

// Supabase/PostgREST tekil bir foreign-key ilişkisini bazen obje bazen
// tek elemanlı dizi olarak döndürebiliyor (bkz. lib/schools-admin.ts'teki
// aynı desen) — ikisini de güvenle ele alır.
function extractAccountType(schools: unknown): AccountType {
  const row = Array.isArray(schools) ? schools[0] : schools;
  const value = (row as { account_type?: string } | null)?.account_type;
  return value === "bireysel_kocluk" ? "bireysel_kocluk" : "dershane";
}

// Uygulama açılışında bir kez çağrılır (AuthGuard), Supabase Auth durumunu
// çözüp senkron getSession() için önbelleğe alır.
export async function initSupabaseSession(): Promise<void> {
  sessionCache = await fetchProfileSession();
  sessionResolved = true;
}

// Supabase Auth durumu değiştiğinde (login/logout/token yenileme) çağrılan
// callback'i kaydeder; dönen fonksiyon dinleyiciyi kaldırır.
export function subscribeSupabaseAuthChanges(onChange: () => void): () => void {
  const supabase = createClient();
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(async () => {
    sessionCache = await fetchProfileSession();
    sessionResolved = true;
    onChange();
  });
  return () => subscription.unsubscribe();
}

export async function logout(): Promise<void> {
  const supabase = createClient();
  await supabase.auth.signOut();
  sessionCache = null;
}

export function getSession(): Session | null {
  return sessionResolved ? sessionCache : null;
}

// Geriye dönük uyumluluk: AuthGuard'ın "oturum yok" dalı gibi senkron
// kalmak zorunda olan eski çağrı yerlerinde kullanılmaya devam eder.
export function clearSession() {
  sessionCache = null;
}
