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

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createAdminClient();

  const { data: existing } = await admin.from("profiles").select("school_id").eq("id", id).single();
  if (!existing) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });

  const auth = await requireYoneticiOrAdmin(existing.school_id);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await request.json();
  const { name, branch, phone, email, password, role, classIds, overrides } = body;

  const profilePatch: Record<string, unknown> = {};
  if (name !== undefined) profilePatch.name = name;
  if (branch !== undefined) profilePatch.branch = branch;
  if (phone !== undefined) profilePatch.phone = phone;
  if (role !== undefined) profilePatch.role = role;
  if (email !== undefined) profilePatch.email = email;
  if (Object.keys(profilePatch).length > 0) {
    const { error } = await admin.from("profiles").update(profilePatch).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (email !== undefined || password) {
    const authPatch: { email?: string; password?: string } = {};
    if (email !== undefined) authPatch.email = email;
    if (password) authPatch.password = password;
    const { error } = await admin.auth.admin.updateUserById(id, authPatch);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (Array.isArray(classIds)) {
    await admin.from("teacher_classes").delete().eq("profile_id", id);
    if (classIds.length > 0) {
      await admin.from("teacher_classes").insert(classIds.map((classId: string) => ({ profile_id: id, class_id: classId })));
    }
  }

  if (overrides !== undefined) {
    await admin.from("permission_overrides").delete().eq("profile_id", id);
    const entries = Object.entries(overrides as Record<string, string>);
    if (entries.length > 0) {
      await admin
        .from("permission_overrides")
        .insert(entries.map(([feature_key, access_level]) => ({ profile_id: id, feature_key, access_level })));
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createAdminClient();

  const { data: existing } = await admin.from("profiles").select("school_id").eq("id", id).single();
  if (!existing) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });

  const auth = await requireYoneticiOrAdmin(existing.school_id);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
