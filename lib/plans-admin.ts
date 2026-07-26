import { createClient } from "./supabase/client";

// Gerçek Supabase `plans` tablosuna bağlı sürüm. Eski lib/plans.ts localStorage
// kullanıyordu; bu dosya onun yerini alır (bkz. supabase/migrations/0012).
export interface Plan {
  id: string;
  name: string;
  price: number;
  desc: string;
  recommended: boolean;
  studentLimit: number | null;
}

export const PLANS_ADMIN_EVENT = "dershane-plans-admin-updated";

interface PlanRow {
  id: string;
  name: string;
  price: number;
  description: string | null;
  recommended: boolean;
  student_limit: number | null;
}

function toPlan(row: PlanRow): Plan {
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    desc: row.description ?? "",
    recommended: row.recommended,
    studentLimit: row.student_limit,
  };
}

export async function getPlansAdmin(): Promise<Plan[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("plans")
    .select("id, name, price, description, recommended, student_limit")
    .order("price");
  if (error || !data) return [];
  return (data as unknown as PlanRow[]).map(toPlan);
}

export async function addPlan(input: Omit<Plan, "id">): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("plans").insert({
    name: input.name,
    price: input.price,
    description: input.desc,
    recommended: input.recommended,
    student_limit: input.studentLimit,
  });
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(PLANS_ADMIN_EVENT));
}

export async function updatePlan(id: string, input: Partial<Omit<Plan, "id">>): Promise<void> {
  const supabase = createClient();
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.price !== undefined) patch.price = input.price;
  if (input.desc !== undefined) patch.description = input.desc;
  if (input.recommended !== undefined) patch.recommended = input.recommended;
  if (input.studentLimit !== undefined) patch.student_limit = input.studentLimit;
  const { error } = await supabase.from("plans").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(PLANS_ADMIN_EVENT));
}

export async function deletePlan(id: string): Promise<void> {
  const supabase = createClient();
  const { count } = await supabase
    .from("schools")
    .select("id", { count: "exact", head: true })
    .eq("plan_id", id);
  if (count && count > 0) {
    throw new Error(`Bu planı kullanan ${count} abone var. Silmeden önce bu aboneleri başka bir plana taşıyın.`);
  }
  const { error } = await supabase.from("plans").delete().eq("id", id);
  if (error) throw new Error(error.message);
  window.dispatchEvent(new Event(PLANS_ADMIN_EVENT));
}
