import type { SchoolRole } from "./permissions";
import { createClient } from "./supabase/client";

export interface Session {
  email: string;
  name: string;
  // Okul rolleri + SaaS sahibi ("admin", /admin paneline gider).
  role: SchoolRole | "admin";
  // lib/teachers.ts kullanıcı kaydının id'si. Sadece legacy (öğretmen/rehber,
  // Aşama 3'e kadar) girişlerde dolu — Supabase Auth (yönetici/super_admin)
  // girişlerinde her zaman undefined (bu roller zaten tam yetkili).
  userId?: number;
}

const VALID_ROLES = new Set(["ogretmen", "rehber", "yonetici", "admin"]);

// ============================================================
// Legacy cookie oturumu — öğretmen/rehber girişleri, Aşama 3'te
// (sınıf/öğrenci/ders programı verisiyle birlikte) Supabase Auth'a taşınacak.
// ============================================================

const COOKIE_NAME = "dershane_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 gün

export function setSession(session: Session) {
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(JSON.stringify(session))}; path=/; max-age=${MAX_AGE}; samesite=lax`;
}

function getLegacyCookieSession(): Session | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]*)`));
  if (!match) return null;
  try {
    const session = JSON.parse(decodeURIComponent(match[1])) as Session;
    if (!VALID_ROLES.has(session.role)) return null;
    return session;
  } catch {
    return null;
  }
}

function clearLegacyCookie() {
  document.cookie = `${COOKIE_NAME}=; path=/; max-age=0`;
}

// ============================================================
// Supabase Auth oturumu — yönetici + super_admin.
// getSession() geriye dönük uyumluluk için senkron kalmalı (24+ çağrı
// noktası), bu yüzden async Supabase kontrolü bir modül-seviyesi önbelleğe
// alınır; AuthGuard bu önbelleği ilk yüklemede doldurur.
// ============================================================

let supabaseSessionCache: Session | null = null;
let supabaseSessionResolved = false;

async function fetchProfileSession(): Promise<Session | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, role")
    .eq("id", user.id)
    .is("deleted_at", null)
    .single();
  if (!profile) return null;

  return {
    email: user.email ?? "",
    name: profile.name,
    role: profile.role === "super_admin" ? "admin" : (profile.role as SchoolRole),
  };
}

// Uygulama açılışında bir kez çağrılır (AuthGuard), Supabase Auth durumunu
// çözüp senkron getSession() için önbelleğe alır.
export async function initSupabaseSession(): Promise<void> {
  supabaseSessionCache = await fetchProfileSession();
  supabaseSessionResolved = true;
}

// Supabase Auth durumu değiştiğinde (login/logout/token yenileme) çağrılan
// callback'i kaydeder; dönen fonksiyon dinleyiciyi kaldırır.
export function subscribeSupabaseAuthChanges(onChange: () => void): () => void {
  const supabase = createClient();
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(async () => {
    supabaseSessionCache = await fetchProfileSession();
    supabaseSessionResolved = true;
    onChange();
  });
  return () => subscription.unsubscribe();
}

export async function logout(): Promise<void> {
  const supabase = createClient();
  await supabase.auth.signOut();
  supabaseSessionCache = null;
  clearLegacyCookie();
}

// ============================================================
// Birleşik oturum okuma — mevcut tüm çağrı noktaları bunu kullanır.
// ============================================================

export function getSession(): Session | null {
  if (supabaseSessionResolved && supabaseSessionCache) return supabaseSessionCache;
  return getLegacyCookieSession();
}

// Geriye dönük uyumluluk: eskiden sadece legacy cookie'yi temizlerdi.
// Supabase oturumu için logout() kullanılmalı; bu fonksiyon senkron kalmak
// zorunda olan eski çağrı yerlerinde (AuthGuard'ın "oturum yok" dalı gibi) kullanılmaya devam eder.
export function clearSession() {
  clearLegacyCookie();
}
