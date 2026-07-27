import { getSession } from "./session";
import { ROSTER_EVENT } from "./data";

// Supabase Auth kullanıcısı oluşturmak/silmek service-role gerektirir; bu yüzden
// server route'una gider (app/api/students) — aynı desen lib/teachers.ts'teki gibi.
export async function createStudentAccount(studentId: string, email: string, password: string): Promise<void> {
  const session = getSession();
  const res = await fetch("/api/students", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studentId, email, password, schoolId: session?.schoolId }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Hesap oluşturulamadı.");
  window.dispatchEvent(new Event(ROSTER_EVENT));
}

// E-posta ve/veya yeni şifre günceller — eski şifre hiçbir zaman okunamaz
// (Supabase Auth tek yönlü hash'ler), burada sadece yenisi atanır.
export async function updateStudentAccount(studentId: string, patch: { email?: string; password?: string }): Promise<void> {
  const res = await fetch(`/api/students/${studentId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Hesap güncellenemedi.");
  if (patch.email) window.dispatchEvent(new Event(ROSTER_EVENT));
}

export async function removeStudentAccount(studentId: string): Promise<void> {
  const res = await fetch(`/api/students/${studentId}`, { method: "DELETE" });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Hesap kaldırılamadı.");
  window.dispatchEvent(new Event(ROSTER_EVENT));
}
