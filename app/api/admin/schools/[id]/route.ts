import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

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

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await params;
  const admin = createAdminClient();

  const { data: existing } = await admin.from("schools").select("id").eq("id", id).single();
  if (!existing) return NextResponse.json({ error: "Okul bulunamadı." }, { status: 404 });

  const body = await request.json();
  const { planId, subStart, subEnd, status, ownerName, ownerEmail, ownerPassword, accountType } = body;
  if (accountType !== undefined && accountType !== "dershane" && accountType !== "bireysel_kocluk") {
    return NextResponse.json({ error: "Geçersiz hesap türü." }, { status: 400 });
  }

  const schoolPatch: Record<string, unknown> = {};
  if (planId !== undefined) schoolPatch.plan_id = planId;
  if (subStart !== undefined) schoolPatch.sub_start = subStart;
  if (subEnd !== undefined) schoolPatch.sub_end = subEnd;
  if (status !== undefined) schoolPatch.status = status;
  if (accountType !== undefined) schoolPatch.account_type = accountType;
  if (Object.keys(schoolPatch).length > 0) {
    const { error } = await admin.from("schools").update(schoolPatch).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (ownerName !== undefined || ownerEmail !== undefined || ownerPassword || status !== undefined) {
    const { data: owner } = await admin
      .from("profiles")
      .select("id")
      .eq("school_id", id)
      .eq("is_owner", true)
      .single();

    if (owner) {
      const profilePatch: Record<string, unknown> = {};
      if (ownerName !== undefined) profilePatch.name = ownerName;
      if (ownerEmail !== undefined) profilePatch.email = ownerEmail;
      if (Object.keys(profilePatch).length > 0) {
        const { error } = await admin.from("profiles").update(profilePatch).eq("id", owner.id);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      }

      if (ownerEmail !== undefined || ownerPassword) {
        const authPatch: { email?: string; password?: string } = {};
        if (ownerEmail !== undefined) authPatch.email = ownerEmail;
        if (ownerPassword) authPatch.password = ownerPassword;
        const { error } = await admin.auth.admin.updateUserById(owner.id, authPatch);
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      }

      // Durum "active" değilse (pending/expired) hesap sahibi giriş yapamasın;
      // "active"e dönülünce ban kaldırılsın. Böylece Düzenle'deki Durum
      // seçimi de, "Sil" butonuyla aynı şekilde gerçekten login'i engeller.
      if (status === "active") {
        await admin.auth.admin.updateUserById(owner.id, { ban_duration: "none" });
      } else if (status === "pending" || status === "expired") {
        await admin.auth.admin.updateUserById(owner.id, { ban_duration: "876000h" });
      }
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await params;
  const admin = createAdminClient();

  const { data: existing } = await admin.from("schools").select("id").eq("id", id).single();
  if (!existing) return NextResponse.json({ error: "Okul bulunamadı." }, { status: 404 });

  // "Silme" = devre dışı bırakma (geri alınabilir). Hiçbir satır silinmez.
  const { error: schoolError } = await admin.from("schools").update({ status: "expired" }).eq("id", id);
  if (schoolError) return NextResponse.json({ error: schoolError.message }, { status: 400 });

  const { data: owner } = await admin
    .from("profiles")
    .select("id")
    .eq("school_id", id)
    .eq("is_owner", true)
    .single();

  if (owner) {
    const { error: banError } = await admin.auth.admin.updateUserById(owner.id, { ban_duration: "876000h" });
    if (banError) return NextResponse.json({ error: banError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
