// Aşama 3: içerik verisi (data/*.json) + lib/teachers.ts varsayılan öğretmenleri
// gerçek Supabase projesine (Demo Dershane okulu altına) aktarır.
//
// Eski sayısal id -> yeni uuid eşlemeleri bellekte tutulur ki FK'lar
// (student.classId, examResult.studentId, ...) doğru satırlara bağlansın.
//
// Çalıştırma: node scripts/seed-content.mjs
// Gerekli env: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY (.env.local)

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// .env.local basit parser (proje içinde dotenv bağımlılığı yok).
function loadEnvLocal() {
  try {
    const raw = readFileSync(path.join(root, ".env.local"), "utf8");
    for (const line of raw.split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  } catch {
    // yoksa ortam değişkenleri zaten set edilmiş olmalı
  }
}
loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SECRET_KEY ortam değişkenleri gerekli.");
  process.exit(1);
}

const supabase = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function readJson(name) {
  return JSON.parse(readFileSync(path.join(root, "data", name), "utf8"));
}

function genPassword() {
  return crypto.randomBytes(9).toString("base64").replace(/[+/=]/g, "x");
}

const DEFAULT_YEAR = "2025-2026";

async function ensureDemoSchool() {
  const { data, error } = await supabase.from("schools").select("id, name").eq("name", "Demo Dershane").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Demo Dershane okulu bulunamadı — önce scripts/seed-identity.mjs çalıştırılmalı.");
  return data.id;
}

async function ensureAcademicYear(schoolId, label) {
  const { data: existing, error: selErr } = await supabase
    .from("academic_years")
    .select("id")
    .eq("school_id", schoolId)
    .eq("label", label)
    .maybeSingle();
  if (selErr) throw selErr;
  if (existing) return existing.id;
  const { data, error } = await supabase
    .from("academic_years")
    .insert({ school_id: schoolId, label, is_active: true })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

async function seedClasses(schoolId) {
  const classes = readJson("classes.json");
  const map = new Map();
  for (const c of classes) {
    const { data: existing } = await supabase
      .from("classes")
      .select("id")
      .eq("school_id", schoolId)
      .eq("name", c.name)
      .is("deleted_at", null)
      .maybeSingle();
    if (existing) {
      map.set(c.id, existing.id);
      continue;
    }
    const { data, error } = await supabase
      .from("classes")
      .insert({ school_id: schoolId, name: c.name })
      .select("id")
      .single();
    if (error) throw error;
    map.set(c.id, data.id);
  }
  console.log(`classes: ${map.size} satır hazır`);
  return map;
}

async function seedStudents(schoolId, classMap) {
  const students = readJson("students.json");
  const map = new Map();
  for (const s of students) {
    const classId = classMap.get(s.classId) ?? null;
    const { data: existing } = await supabase
      .from("students")
      .select("id")
      .eq("school_id", schoolId)
      .eq("school_no", s.schoolNo)
      .is("deleted_at", null)
      .maybeSingle();
    if (existing) {
      map.set(s.id, existing.id);
      continue;
    }
    const { data, error } = await supabase
      .from("students")
      .insert({
        school_id: schoolId,
        class_id: classId,
        name: s.name,
        school_no: s.schoolNo,
        tc: s.tc,
        tel: s.tel,
        veli: s.veli,
        veli_tel: s.veliTel,
        email: s.email,
        address: s.address,
      })
      .select("id")
      .single();
    if (error) throw error;
    map.set(s.id, data.id);
  }
  console.log(`students: ${map.size} satır hazır`);
  return map;
}

async function seedExams(schoolId, academicYearId, classMap) {
  const exams = readJson("exams.json");
  const map = new Map();
  for (const e of exams) {
    const { data: existing } = await supabase
      .from("exams")
      .select("id")
      .eq("school_id", schoolId)
      .eq("name", e.name)
      .eq("date", e.date)
      .is("deleted_at", null)
      .maybeSingle();
    let examId;
    if (existing) {
      examId = existing.id;
    } else {
      const { data, error } = await supabase
        .from("exams")
        .insert({
          school_id: schoolId,
          academic_year_id: academicYearId,
          name: e.name,
          date: e.date,
          type: e.type,
        })
        .select("id")
        .single();
      if (error) throw error;
      examId = data.id;
    }
    map.set(e.id, examId);
    const classRows = (e.classIds ?? [])
      .map((cid) => classMap.get(cid))
      .filter(Boolean)
      .map((class_id) => ({ exam_id: examId, class_id }));
    if (classRows.length) {
      await supabase.from("exam_classes").upsert(classRows, { onConflict: "exam_id,class_id" });
    }
  }
  console.log(`exams: ${map.size} satır hazır`);
  return map;
}

async function seedExamResults(examMap, studentMap) {
  const results = readJson("exam-results.json");
  const rows = results
    .map((r) => ({
      exam_id: examMap.get(r.examId),
      student_id: studentMap.get(r.studentId),
      turkce: r.turkce,
      matematik: r.matematik,
      sosyal: r.sosyal,
      fen: r.fen,
    }))
    .filter((r) => r.exam_id && r.student_id);
  if (rows.length) {
    const { error } = await supabase.from("exam_results").upsert(rows, { onConflict: "exam_id,student_id" });
    if (error) throw error;
  }
  console.log(`exam_results: ${rows.length} satır hazır`);
}

async function seedHomeworks(schoolId, academicYearId, classMap, studentMap) {
  const homeworks = readJson("homeworks.json");
  const classByName = new Map();
  for (const [, id] of classMap) {
    /* noop, we need name->id, build separately below */
  }
  const classesRaw = readJson("classes.json");
  for (const c of classesRaw) classByName.set(c.name, classMap.get(c.id));

  for (const h of homeworks) {
    const { data: existing } = await supabase
      .from("homeworks")
      .select("id")
      .eq("school_id", schoolId)
      .eq("title", h.title)
      .is("deleted_at", null)
      .maybeSingle();
    let hwId;
    const classId = classByName.get(h.class) ?? null;
    if (existing) {
      hwId = existing.id;
    } else {
      const { data, error } = await supabase
        .from("homeworks")
        .insert({
          school_id: schoolId,
          academic_year_id: academicYearId,
          title: h.title,
          lesson: h.lesson,
          class_id: classId,
          due_date: h.dueDate,
          type: h.type,
          description: h.desc ?? null,
        })
        .select("id")
        .single();
      if (error) throw error;
      hwId = data.id;
    }
    const progressEntries = Object.entries(h.progress ?? {});
    const studentRows = (h.studentIds ?? [])
      .map((sid) => studentMap.get(sid))
      .filter(Boolean)
      .map((student_id) => ({ homework_id: hwId, student_id }));
    if (studentRows.length) {
      await supabase.from("homework_students").upsert(studentRows, { onConflict: "homework_id,student_id" });
    }
    const progressRows = progressEntries
      .map(([oldSid, done]) => ({ student_id: studentMap.get(Number(oldSid)), done }))
      .filter((r) => r.student_id)
      .map((r) => ({ homework_id: hwId, student_id: r.student_id, done: r.done }));
    if (progressRows.length) {
      await supabase.from("homework_progress").upsert(progressRows, { onConflict: "homework_id,student_id" });
    }
  }
  console.log(`homeworks: ${homeworks.length} satır hazır`);
}

async function seedSettings(schoolId) {
  const s = readJson("settings.json");
  const { data: existing } = await supabase.from("settings").select("id").eq("school_id", schoolId).maybeSingle();
  const payload = {
    school_id: schoolId,
    kurum_adi: s.kurumAdi,
    adres: s.adres,
    telefon: s.telefon,
    eposta: s.eposta,
    web: s.web,
    egitim_yili: s.egitimYili,
    donem_baslangic: s.donemBaslangic,
    donem_bitis: s.donemBitis,
    tema: s.tema,
    dil: s.dil,
  };
  if (existing) {
    const { error } = await supabase.from("settings").update(payload).eq("id", existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("settings").insert(payload);
    if (error) throw error;
  }
  console.log("settings: hazır");
}

// lib/teachers.ts DEFAULT_TEACHERS + ensureSeedUsers'daki "Öğr. Ahmet" hesabı.
// (localStorage'da kullanıcı tarafından eklenmiş ek öğretmenler bu scriptin
// kapsamı dışında — bu script sadece kod içi statik seed verisini taşır;
// gerçek kullanıcı verisi varsa app/api/teachers ile ayrıca girilmeli.)
const SEED_TEACHERS = [
  { email: "mustafa@dershane.com", name: "Mustafa Hoca", branch: "Matematik", phone: "0532 111 22 33", role: "ogretmen" },
  { email: "ayse@dershane.com", name: "Ayşe Hoca", branch: "Fizik", phone: "0533 222 33 44", role: "ogretmen" },
  { email: "ali@dershane.com", name: "Ali Hoca", branch: "Kimya", phone: "0534 333 44 55", role: "ogretmen" },
  { email: "ogretmen@dershane.com", name: "Öğr. Ahmet", branch: "", phone: "-", role: "yonetici" },
];

async function seedTeachers(schoolId, classMap) {
  const created = [];
  for (const t of SEED_TEACHERS) {
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("id")
      .eq("school_id", schoolId)
      .eq("name", t.name)
      .maybeSingle();
    if (existingProfile) {
      console.log(`teacher zaten var, atlandı: ${t.email}`);
      continue;
    }
    const password = genPassword();
    const { data: userRes, error: userErr } = await supabase.auth.admin.createUser({
      email: t.email,
      password,
      email_confirm: true,
    });
    if (userErr) {
      // Kullanıcı zaten auth.users'ta var olabilir (ör. tekrar çalıştırma) — profil yoksa devam et.
      console.error(`kullanıcı oluşturulamadı (${t.email}): ${userErr.message}`);
      continue;
    }
    const { error: profileErr } = await supabase.from("profiles").insert({
      id: userRes.user.id,
      school_id: schoolId,
      name: t.name,
      role: t.role,
      branch: t.branch || null,
      phone: t.phone,
      is_owner: false,
    });
    if (profileErr) {
      console.error(`profil oluşturulamadı (${t.email}): ${profileErr.message}`);
      continue;
    }
    created.push({ email: t.email, password });
  }
  return created;
}

async function main() {
  const schoolId = await ensureDemoSchool();
  console.log("Demo Dershane school_id:", schoolId);
  const academicYearId = await ensureAcademicYear(schoolId, DEFAULT_YEAR);

  const classMap = await seedClasses(schoolId);
  const studentMap = await seedStudents(schoolId, classMap);
  const examMap = await seedExams(schoolId, academicYearId, classMap);
  await seedExamResults(examMap, studentMap);
  await seedHomeworks(schoolId, academicYearId, classMap, studentMap);
  await seedSettings(schoolId);
  const teacherAccounts = await seedTeachers(schoolId, classMap);

  console.log("\n=== Yeni öğretmen hesapları ===");
  for (const acc of teacherAccounts) {
    console.log(`${acc.email} / ${acc.password}`);
  }
  if (teacherAccounts.length === 0) {
    console.log("(yeni hesap oluşturulmadı — muhtemelen zaten mevcuttu)");
  }
  console.log("\nSeed tamamlandı.");
}

main().catch((err) => {
  console.error("Seed script hata ile durdu:", err);
  process.exit(1);
});
