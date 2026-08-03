import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Çağıranın super_admin olduğunu doğrular. Admin client RLS'i bypass ettiği
// için bu kontrol route seviyesinde şart.
async function requireSuperAdmin() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, status: 401, error: "Oturum bulunamadı." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (!profile || profile.role !== "super_admin") {
    return { ok: false as const, status: 403, error: "Bu işlem için süper admin yetkisi gerekir." };
  }
  return { ok: true as const };
}

export async function POST(request: NextRequest) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await request.json();
  const { schoolName, ownerName, ownerEmail, ownerPassword, planId, subStart, subEnd, accountType } = body;
  if (!schoolName || !ownerName || !ownerEmail || !ownerPassword || !planId || !subStart || !subEnd) {
    return NextResponse.json({ error: "Eksik alan." }, { status: 400 });
  }
  if (accountType !== undefined && accountType !== "dershane" && accountType !== "bireysel_kocluk") {
    return NextResponse.json({ error: "Geçersiz hesap türü." }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: school, error: schoolError } = await admin
    .from("schools")
    .insert({
      name: schoolName,
      plan_id: planId,
      sub_start: subStart,
      sub_end: subEnd,
      status: "active",
      account_type: accountType ?? "dershane",
    })
    .select("id")
    .single();
  if (schoolError || !school) {
    return NextResponse.json({ error: schoolError?.message ?? "Okul oluşturulamadı." }, { status: 400 });
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: ownerEmail,
    password: ownerPassword,
    email_confirm: true,
  });
  if (createError || !created.user) {
    await admin.from("schools").delete().eq("id", school.id);
    return NextResponse.json({ error: createError?.message ?? "Kullanıcı oluşturulamadı." }, { status: 400 });
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    school_id: school.id,
    name: ownerName,
    role: "yonetici",
    is_owner: true,
    email: ownerEmail,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    await admin.from("schools").delete().eq("id", school.id);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  return NextResponse.json({ id: school.id });
}
