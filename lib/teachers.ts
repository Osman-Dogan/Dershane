import type { AccessLevel, FeatureKey, SchoolRole } from "./permissions";
import { createClient } from "./supabase/client";
import { getSession } from "./session";

// Teacher artık profiles + permission_overrides + teacher_classes'ın
// birleşimi (bkz. supabase/SCHEMA_PLAN.md). Kimlik doğrulama gerçek
// Supabase Auth üzerinden yapılır — bu modül sadece profil verisini okur/yazar.
export interface Teacher {
  id: string;
  name: string;
  branch: string; // rehber/yönetici için boş olabilir
  phone: string;
  email?: string;
  role?: SchoolRole; // eksikse "ogretmen" varsayılır
  classIds?: string[]; // öğretmene atanan sınıflar
  overrides?: Partial<Record<FeatureKey, AccessLevel>>; // kullanıcı bazlı yetki ezmeleri
}

export const TEACHERS_EVENT = "dershane-teachers-updated";

interface ProfileRow {
  id: string;
  name: string;
  email: string | null;
  role: string;
  branch: string | null;
  phone: string | null;
  permission_overrides: { feature_key: FeatureKey; access_level: AccessLevel }[];
  teacher_classes: { class_id: string }[];
}

function toTeacher(row: ProfileRow): Teacher {
  const overrides: Partial<Record<FeatureKey, AccessLevel>> = {};
  for (const o of row.permission_overrides ?? []) overrides[o.feature_key] = o.access_level;
  return {
    id: row.id,
    name: row.name,
    branch: row.branch ?? "",
    phone: row.phone ?? "-",
    email: row.email ?? undefined,
    role: row.role as SchoolRole,
    classIds: (row.teacher_classes ?? []).map((c) => c.class_id),
    overrides: Object.keys(overrides).length > 0 ? overrides : undefined,
  };
}

export async function getTeachers(): Promise<Teacher[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, name, email, role, branch, phone, permission_overrides(feature_key, access_level), teacher_classes(class_id)")
    .in("role", ["ogretmen", "rehber", "yonetici"])
    .is("deleted_at", null)
    .order("name");
  if (error || !data) return [];
  return (data as unknown as ProfileRow[]).map(toTeacher);
}

export async function getTeacherById(id: string): Promise<Teacher | undefined> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, name, email, role, branch, phone, permission_overrides(feature_key, access_level), teacher_classes(class_id)")
    .eq("id", id)
    .is("deleted_at", null)
    .single();
  if (error || !data) return undefined;
  return toTeacher(data as unknown as ProfileRow);
}

export interface TeacherInput {
  name: string;
  branch: string;
  phone: string;
  email: string;
  password: string;
  role: SchoolRole;
  classIds: string[];
}

// Supabase Auth kullanıcısı oluşturmak service-role gerektirir; bu yüzden
// create/update/delete server route'una (app/api/teachers) gider.
export async function addTeacher(input: TeacherInput): Promise<Teacher> {
  const session = getSession();
  const res = await fetch("/api/teachers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...input, schoolId: session?.schoolId }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Kullanıcı oluşturulamadı.");
  const teacher = (await res.json()) as Teacher;
  window.dispatchEvent(new Event(TEACHERS_EVENT));
  return teacher;
}

export async function updateTeacher(
  id: string,
  patch: Partial<Omit<TeacherInput, "password">> & { password?: string; overrides?: Partial<Record<FeatureKey, AccessLevel>> }
): Promise<void> {
  const res = await fetch(`/api/teachers/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Kullanıcı güncellenemedi.");
  window.dispatchEvent(new Event(TEACHERS_EVENT));
}

export async function deleteTeacher(id: string): Promise<void> {
  const res = await fetch(`/api/teachers/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Kullanıcı silinemedi.");
  window.dispatchEvent(new Event(TEACHERS_EVENT));
}

// Son yöneticinin silinmesini/rolünün düşürülmesini engellemek için.
export async function countYonetici(): Promise<number> {
  const supabase = createClient();
  const { count } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "yonetici")
    .is("deleted_at", null);
  return count ?? 0;
}
