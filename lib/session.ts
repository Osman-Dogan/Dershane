import type { SchoolRole } from "./permissions";

export interface Session {
  email: string;
  name: string;
  // Okul rolleri + SaaS sahibi ("admin", /admin paneline gider).
  role: SchoolRole | "admin";
  // lib/teachers.ts kullanıcı kaydının id'si. Admin ve abone (okul sahibi)
  // girişlerinde yoktur — abone girişi userId'siz "yonetici" sayılır.
  userId?: number;
}

const VALID_ROLES = new Set(["ogretmen", "rehber", "yonetici", "admin"]);

const COOKIE_NAME = "dershane_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 gün

export function setSession(session: Session) {
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(JSON.stringify(session))}; path=/; max-age=${MAX_AGE}; samesite=lax`;
}

export function getSession(): Session | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]*)`));
  if (!match) return null;
  try {
    const session = JSON.parse(decodeURIComponent(match[1])) as Session;
    // RBAC öncesi çerezler ("teacher" gibi eski roller) geçersiz sayılır.
    if (!VALID_ROLES.has(session.role)) return null;
    return session;
  } catch {
    return null;
  }
}

export function clearSession() {
  document.cookie = `${COOKIE_NAME}=; path=/; max-age=0`;
}
