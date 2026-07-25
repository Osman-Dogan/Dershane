import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Çağıranın yönetici (kendi okulu) veya super_admin olduğunu doğrular.
// Admin client RLS'i bypass ettiği için bu kontrol route seviyesinde şart.
async function requireYoneticiOrAdmin(schoolId: string | undefined) {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, status: 401, error: "Oturum bulunamadı." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, school_id")
    .eq("id", user.id)
    .single();
  if (!profile) return { ok: false as const, status: 403, error: "Yetkisiz." };
  if (profile.role === "super_admin") return { ok: true as const };
  if (profile.role === "yonetici" && profile.school_id === schoolId) return { ok: true as const };
  return { ok: false as const, status: 403, error: "Bu işlem için yönetici yetkisi gerekir." };
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, branch, phone, email, password, role, classIds, schoolId } = body;
  if (!name || !email || !password || !role || !schoolId) {
    return NextResponse.json({ error: "Eksik alan." }, { status: 400 });
  }

  const auth = await requireYoneticiOrAdmin(schoolId);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const admin = createAdminClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) {
    return NextResponse.json({ error: createError?.message ?? "Kullanıcı oluşturulamadı." }, { status: 400 });
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    school_id: schoolId,
    name,
    role,
    branch: role === "ogretmen" ? branch : "",
    phone: phone || "-",
    email,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  if (Array.isArray(classIds) && classIds.length > 0) {
    await admin.from("teacher_classes").insert(classIds.map((classId: string) => ({ profile_id: created.user.id, class_id: classId })));
  }

  return NextResponse.json({
    id: created.user.id,
    name,
    branch: role === "ogretmen" ? branch : "",
    phone: phone || "-",
    email,
    role,
    classIds: classIds ?? [],
  });
}
