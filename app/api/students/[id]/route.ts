import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function requireYoneticiOrAdmin(schoolId: string | null) {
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

// Şifre/e-posta güncelleme: { id } burada students.id'dir, auth_user_id
// üzerinden Supabase Auth kullanıcısına yönlendirilir (app/api/teachers/[id]/
// route.ts PATCH ile aynı desen). Eski şifre hiçbir zaman okunamaz (Supabase
// Auth şifreleri tek yönlü hash'ler) — burada sadece YENİ şifre/e-posta atanır.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createAdminClient();

  const { data: student } = await admin.from("students").select("school_id, auth_user_id").eq("id", id).single();
  if (!student) return NextResponse.json({ error: "Öğrenci bulunamadı." }, { status: 404 });
  if (!student.auth_user_id) return NextResponse.json({ error: "Bu öğrencinin hesabı yok." }, { status: 400 });

  const auth = await requireYoneticiOrAdmin(student.school_id);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { email, password } = await request.json();
  if (!email && !password) return NextResponse.json({ error: "E-posta veya şifre gerekli." }, { status: 400 });

  const authPatch: { email?: string; password?: string } = {};
  if (email) authPatch.email = email;
  if (password) authPatch.password = password;
  const { error } = await admin.auth.admin.updateUserById(student.auth_user_id, authPatch);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (email) await admin.from("students").update({ email }).eq("id", id);
  return NextResponse.json({ ok: true });
}

// Hesabı kaldırma: Auth kullanıcısı silinir, students satırı (öğrenci
// kaydının kendisi) kalır — sadece auth_user_id null'a döner.
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createAdminClient();

  const { data: student } = await admin.from("students").select("school_id, auth_user_id").eq("id", id).single();
  if (!student) return NextResponse.json({ error: "Öğrenci bulunamadı." }, { status: 404 });
  if (!student.auth_user_id) return NextResponse.json({ ok: true });

  const auth = await requireYoneticiOrAdmin(student.school_id);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const authUserId = student.auth_user_id;
  // ÖNEMLİ: auth_user_id önce null'lanır, SONRA auth kullanıcısı silinir.
  // students.auth_user_id -> auth.users(id) foreign key'i "on delete" eylemi
  // belirtilmeden tanımlandığı için (varsayılan NO ACTION), sıra tersine
  // çevrilirse (önce deleteUser) Postgres bu satır hâlâ referans verirken
  // auth.users satırının silinmesine izin vermeyip hata döndürüyordu — "Hesabı
  // Kaldır" tıklanınca hep bu yüzden başarısız oluyordu.
  const { error: unlinkError } = await admin.from("students").update({ auth_user_id: null }).eq("id", id);
  if (unlinkError) return NextResponse.json({ error: unlinkError.message }, { status: 400 });

  const { error } = await admin.auth.admin.deleteUser(authUserId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
