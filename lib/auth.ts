export type Role = "admin";

export interface Account {
  email: string;
  password: string;
  role: Role;
  name: string;
}

// SaaS sahibi (admin paneli) hesabı — okul içi kullanıcılar artık
// lib/teachers.ts kullanıcı kayıtlarından giriş yapar (bkz. findTeacherAccount).
export const ACCOUNTS: Account[] = [
  { email: "admin@dershane.com", password: "admin123", role: "admin", name: "Sistem Yöneticisi" },
];

export function findAccount(email: string, password: string): Account | undefined {
  const normalized = email.trim().toLocaleLowerCase("tr");
  return ACCOUNTS.find((a) => a.email === normalized && a.password === password);
}
