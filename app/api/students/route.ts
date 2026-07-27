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

// Öğrenci hesabı oluşturma: öğrenci zaten `students` tablosunda bir satır
// olarak var — burada sadece o satıra bir Supabase Auth kullanıcısı bağlanır
// (auth_user_id). app/api/teachers/route.ts ile aynı desen (service-role
// createUser + rollback-on-failure), tek fark profiles yerine students'a yazılması.
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { studentId, email, password, schoolId } = body;
  if (!studentId || !email || !password || !schoolId) {
    return NextResponse.json({ error: "Eksik alan." }, { status: 400 });
  }

  const auth = await requireYoneticiOrAdmin(schoolId);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const admin = createAdminClient();

  const { data: student } = await admin
    .from("students")
    .select("id, school_id, auth_user_id")
    .eq("id", studentId)
    .single();
  if (!student || student.school_id !== schoolId) {
    return NextResponse.json({ error: "Öğrenci bulunamadı." }, { status: 404 });
  }
  if (student.auth_user_id) {
    return NextResponse.json({ error: "Bu öğrencinin zaten bir hesabı var." }, { status: 400 });
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) {
    return NextResponse.json({ error: createError?.message ?? "Hesap oluşturulamadı." }, { status: 400 });
  }

  const { error: linkError } = await admin
    .from("students")
    .update({ auth_user_id: created.user.id, email })
    .eq("id", studentId);
  if (linkError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: linkError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, authUserId: created.user.id });
}
