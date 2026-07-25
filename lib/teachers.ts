import type { AccessLevel, FeatureKey, SchoolRole } from "./permissions";

// Teacher aynı zamanda sistemin kullanıcı kaydıdır: email+password olan
// kayıtlar giriş yapabilir; role/classIds/overrides RBAC için kullanılır
// (bkz. lib/permissions.ts).
export interface Teacher {
  id: number;
  name: string;
  branch: string; // rehber/yönetici için boş olabilir
  phone: string;
  email?: string;
  password?: string; // düz metin — mevcut subscribers deseniyle tutarlı
  role?: SchoolRole; // eksikse "ogretmen" varsayılır (eski kayıtlar)
  classIds?: number[]; // öğretmene atanan sınıflar
  overrides?: Partial<Record<FeatureKey, AccessLevel>>; // kullanıcı bazlı yetki ezmeleri
}

export const TEACHERS_EVENT = "dershane-teachers-updated";
const TEACHERS_KEY = "dershane-teachers";
// "Öğr. Ahmet" örnek hesabının kullanıcı kaydına dönüştürüldüğünü işaretler;
// bayrak kalıcı olduğu için hesap silinirse bir daha tohumlanmaz.
const USERS_SEEDED_KEY = "dershane-users-seeded-v2";

const DEFAULT_TEACHERS: Teacher[] = [
  { id: 1, name: "Mustafa Hoca", branch: "Matematik", phone: "0532 111 22 33", email: "mustafa@dershane.com" },
  { id: 2, name: "Ayşe Hoca", branch: "Fizik", phone: "0533 222 33 44", email: "ayse@dershane.com" },
  { id: 3, name: "Ali Hoca", branch: "Kimya", phone: "0534 333 44 55", email: "ali@dershane.com" },
];

function readStored(): Teacher[] {
  try {
    const raw = window.localStorage.getItem(TEACHERS_KEY);
    return raw ? (JSON.parse(raw) as Teacher[]) : DEFAULT_TEACHERS;
  } catch {
    return DEFAULT_TEACHERS;
  }
}

function ensureSeedUsers(list: Teacher[]): Teacher[] {
  if (window.localStorage.getItem(USERS_SEEDED_KEY)) return list;
  const nextId = list.length > 0 ? Math.max(...list.map((t) => t.id)) + 1 : 1;
  const seeded: Teacher[] = [
    ...list,
    {
      id: nextId,
      name: "Öğr. Ahmet",
      branch: "",
      phone: "-",
      email: "ogretmen@dershane.com",
      password: "ogretmen123",
      role: "yonetici",
    },
  ];
  window.localStorage.setItem(TEACHERS_KEY, JSON.stringify(seeded));
  window.localStorage.setItem(USERS_SEEDED_KEY, "1");
  return seeded;
}

export function getTeachers(): Teacher[] {
  if (typeof window === "undefined") return DEFAULT_TEACHERS;
  return ensureSeedUsers(readStored());
}

function saveAll(list: Teacher[]) {
  window.localStorage.setItem(TEACHERS_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(TEACHERS_EVENT));
}

export function addTeacher(input: Omit<Teacher, "id">): Teacher {
  const list = getTeachers();
  const id = list.length > 0 ? Math.max(...list.map((t) => t.id)) + 1 : 1;
  const teacher: Teacher = { id, ...input };
  saveAll([...list, teacher]);
  return teacher;
}

export function updateTeacher(id: number, patch: Partial<Omit<Teacher, "id">>) {
  saveAll(getTeachers().map((t) => (t.id === id ? { ...t, ...patch } : t)));
}

export function deleteTeacher(id: number) {
  saveAll(getTeachers().filter((t) => t.id !== id));
}

export function getTeacherById(id: number): Teacher | undefined {
  return getTeachers().find((t) => t.id === id);
}

export function findTeacherAccount(email: string, password: string): Teacher | undefined {
  const normalized = email.trim().toLocaleLowerCase("tr");
  return getTeachers().find(
    (t) => t.email && t.password && t.email.toLocaleLowerCase("tr") === normalized && t.password === password
  );
}

// Son yöneticinin silinmesini/rolünün düşürülmesini engellemek için.
export function countYonetici(): number {
  return getTeachers().filter((t) => t.role === "yonetici").length;
}
