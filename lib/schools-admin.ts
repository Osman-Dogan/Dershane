import { createClient } from "./supabase/client";

// Gerçek Supabase'e bağlı "abone" (okul) yönetimi. Eskiden lib/subscribers.ts
// localStorage kullanıyordu ve gerçek backend'den kopuktu; artık schools +
// profiles (owner) tablolarını kullanır — bkz. app/api/admin/schools/*.
export type SubStatus = "active" | "pending" | "expired";
export type SchoolAccountType = "dershane" | "bireysel_kocluk";

export interface SchoolSubscriber {
  id: string;
  name: string; // okul adı
  planId: string | null;
  planName: string | null;
  subStart: string | null; // ISO yyyy-mm-dd
  subEnd: string | null;
  status: SubStatus;
  accountType: SchoolAccountType;
  ownerId: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
}

export const SCHOOLS_ADMIN_EVENT = "dershane-schools-admin-updated";

interface SchoolRow {
  id: string;
  name: string;
  plan_id: string | null;
  sub_start: string | null;
  sub_end: string | null;
  status: SubStatus;
  account_type: SchoolAccountType;
  plans: { name: string } | { name: string }[] | null;
}

interface OwnerProfileRow {
  id: string;
  school_id: string;
  name: string;
  email: string | null;
}

function planName(plans: SchoolRow["plans"]): string | null {
  if (!plans) return null;
  if (Array.isArray(plans)) return plans[0]?.name ?? null;
  return plans.name ?? null;
}

export async function getSchoolSubscribers(): Promise<SchoolSubscriber[]> {
  const supabase = createClient();
  const { data: schools, error } = await supabase
    .from("schools")
    .select("id, name, plan_id, sub_start, sub_end, status, account_type, plans(name)")
    .order("created_at", { ascending: false });
  if (error || !schools) return [];

  const { data: owners } = await supabase
    .from("profiles")
    .select("id, school_id, name, email")
    .eq("is_owner", true);

  const ownerBySchool = new Map<string, OwnerProfileRow>();
  for (const o of (owners ?? []) as OwnerProfileRow[]) {
    ownerBySchool.set(o.school_id, o);
  }

  return (schools as unknown as SchoolRow[]).map((s) => {
    const owner = ownerBySchool.get(s.id);
    return {
      id: s.id,
      name: s.name,
      planId: s.plan_id,
      planName: planName(s.plans),
      subStart: s.sub_start,
      subEnd: s.sub_end,
      status: s.status,
      accountType: s.account_type,
      ownerId: owner?.id ?? null,
      ownerName: owner?.name ?? null,
      ownerEmail: owner?.email ?? null,
    };
  });
}

export interface CreateSchoolInput {
  schoolName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPassword: string;
  planId: string;
  subStart: string;
  subEnd: string;
  accountType: SchoolAccountType;
}

export async function createSchoolSubscriber(input: CreateSchoolInput): Promise<void> {
  const res = await fetch("/api/admin/schools", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Abone oluşturulamadı.");
  window.dispatchEvent(new Event(SCHOOLS_ADMIN_EVENT));
}

export interface UpdateSchoolInput {
  planId?: string;
  subStart?: string;
  subEnd?: string;
  status?: SubStatus;
  accountType?: SchoolAccountType;
  ownerName?: string;
  ownerEmail?: string;
  ownerPassword?: string;
}

export async function updateSchoolSubscriber(id: string, patch: UpdateSchoolInput): Promise<void> {
  const res = await fetch(`/api/admin/schools/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Abone güncellenemedi.");
  window.dispatchEvent(new Event(SCHOOLS_ADMIN_EVENT));
}

export async function disableSchoolSubscriber(id: string): Promise<void> {
  const res = await fetch(`/api/admin/schools/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Abone devre dışı bırakılamadı.");
  window.dispatchEvent(new Event(SCHOOLS_ADMIN_EVENT));
}
