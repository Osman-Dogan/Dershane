import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SECRET_KEY ortam değişkenleri gerekli.");
  process.exit(1);
}

const supabase = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function genPassword() {
  return crypto.randomBytes(9).toString("base64").replace(/[+/=]/g, "x");
}

async function ensureUser(email, password, name, role, schoolId) {
  const { data: created, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) {
    console.error(`Kullanıcı oluşturulamadı (${email}):`, error.message);
    return null;
  }
  const { error: profileError } = await supabase.from("profiles").insert({
    id: created.user.id,
    school_id: schoolId,
    name,
    role,
    is_owner: role === "yonetici",
  });
  if (profileError) {
    console.error(`Profil oluşturulamadı (${email}):`, profileError.message);
    return null;
  }
  return created.user.id;
}

async function main() {
  const adminPassword = genPassword();
  const adminId = await ensureUser(
    "erosgaming1420@gmail.com",
    adminPassword,
    "Sistem Yöneticisi",
    "super_admin",
    null
  );
  if (adminId) console.log(`super_admin: erosgaming1420@gmail.com / ${adminPassword}`);

  const { data: school, error: schoolError } = await supabase
    .from("schools")
    .insert({ name: "Demo Dershane", status: "active" })
    .select()
    .single();
  if (schoolError) {
    console.error("Demo okul oluşturulamadı:", schoolError.message);
    return;
  }

  const ownerPassword = genPassword();
  const ownerId = await ensureUser(
    "demo-yonetici@dershane.com",
    ownerPassword,
    "Demo Yönetici",
    "yonetici",
    school.id
  );
  if (ownerId) console.log(`yönetici (demo): demo-yonetici@dershane.com / ${ownerPassword}`);
}

main();
