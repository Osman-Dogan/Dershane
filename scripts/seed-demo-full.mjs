// Görüşme öncesi test için: uygulamadaki HER özelliği (denemeler, yazılılar,
// ödevler, etütler + canlı yoklama, ders programı + "derse başla" pop-up'ı,
// görüşme notları, devamsızlık, çalışma programı, karne, öğrenci girişi,
// rehber hesabı) canlı verilerle deneyebilmek için baştan sona yeni bir
// "Demo Test Dershanesi" okulu kurar. Var olan Demo Dershane'e dokunmaz.
//
// Çalıştırma: node scripts/seed-demo-full.mjs
// Gerekli env: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY (.env.local)

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

function loadEnvLocal() {
  try {
    const raw = readFileSync(path.join(root, ".env.local"), "utf8");
    for (const line of raw.split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  } catch {}
}
loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SECRET_KEY ortam değişkenleri gerekli.");
  process.exit(1);
}

const admin = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });

const SCHOOL_NAME = "Demo Test Dershanesi";
const YEAR_LABEL = "2025-2026";
const DERS_GUNLERI = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const accounts = [];

function genPassword() {
  return "Test" + crypto.randomBytes(4).toString("hex") + "!1";
}

function todayGunAdi() {
  const jsDay = new Date().getDay(); // 0=Pazar
  const idx = jsDay - 1;
  if (idx < 0 || idx >= DERS_GUNLERI.length) return null;
  return DERS_GUNLERI[idx];
}

function isoDate(d) {
  return d.toISOString().split("T")[0];
}

function hhmm(d) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

async function createUser(email, password, name, role, schoolId, extra = {}) {
  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(`auth user (${email}): ${error.message}`);
  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    school_id: schoolId,
    name,
    role,
    is_owner: role === "yonetici" && extra.isOwner !== false,
    branch: extra.branch ?? null,
    phone: extra.phone ?? null,
  });
  if (profileError) throw new Error(`profile (${email}): ${profileError.message}`);
  accounts.push({ email, password, role, name });
  return created.user.id;
}

async function main() {
  console.log(`\n=== "${SCHOOL_NAME}" kuruluyor ===\n`);

  // 1) Okul + dönem
  const { data: school, error: schoolErr } = await admin
    .from("schools")
    .insert({ name: SCHOOL_NAME, status: "active", account_type: "dershane" })
    .select("id")
    .single();
  if (schoolErr) throw new Error(`school: ${schoolErr.message}`);
  const schoolId = school.id;
  console.log("school_id:", schoolId);

  const { data: year, error: yearErr } = await admin
    .from("academic_years")
    .insert({ school_id: schoolId, label: YEAR_LABEL, is_active: true })
    .select("id")
    .single();
  if (yearErr) throw new Error(`academic_year: ${yearErr.message}`);
  const yearId = year.id;

  // 2) Kadro: yönetici, rehber, 2 öğretmen
  const yoneticiPw = genPassword();
  const yoneticiId = await createUser("yonetici@demotest.com", yoneticiPw, "Deniz Yönetici", "yonetici", schoolId);

  const rehberPw = genPassword();
  const rehberId = await createUser("rehber@demotest.com", rehberPw, "Elif Rehber", "rehber", schoolId, { isOwner: false });

  const matematikPw = genPassword();
  const matematikId = await createUser("matematik@demotest.com", matematikPw, "Mustafa Hoca", "ogretmen", schoolId, {
    branch: "Matematik",
    phone: "0532 111 22 33",
  });

  const fizikPw = genPassword();
  const fizikId = await createUser("fizik@demotest.com", fizikPw, "Ayşe Hoca", "ogretmen", schoolId, {
    branch: "Fizik",
    phone: "0533 222 33 44",
  });
  console.log("kadro: yönetici, rehber, 2 öğretmen oluşturuldu");

  // 3) Sınıflar
  const classNames = ["11-A", "12-B"];
  const classIds = {};
  for (const name of classNames) {
    const { data, error } = await admin.from("classes").insert({ school_id: schoolId, name }).select("id").single();
    if (error) throw new Error(`class ${name}: ${error.message}`);
    classIds[name] = data.id;
  }
  await admin.from("teacher_classes").insert([
    { profile_id: matematikId, class_id: classIds["11-A"] },
    { profile_id: matematikId, class_id: classIds["12-B"] },
    { profile_id: fizikId, class_id: classIds["11-A"] },
  ]);
  console.log("sınıflar:", classNames.join(", "));

  // 4) Öğrenciler (11-A: Sayısal ağırlıklı, 12-B: karışık) — birkaçına giriş hesabı
  const studentDefs = [
    { name: "Ahmet Yılmaz", classId: "11-A", no: "1101", alan: "Sayısal", login: true },
    { name: "Zeynep Kaya", classId: "11-A", no: "1102", alan: "Sayısal", login: true },
    { name: "Mehmet Demir", classId: "11-A", no: "1103", alan: "Eşit Ağırlık", login: false },
    { name: "Elif Şahin", classId: "11-A", no: "1104", alan: "Sayısal", login: false },
    { name: "Ali Çelik", classId: "11-A", no: "1105", alan: "Sözel", login: false },
    { name: "Ayşe Arslan", classId: "12-B", no: "1201", alan: "Sayısal", login: true },
    { name: "Burak Doğan", classId: "12-B", no: "1202", alan: "Eşit Ağırlık", login: false },
    { name: "Selin Aydın", classId: "12-B", no: "1203", alan: "Sözel", login: false },
    { name: "Emre Yıldız", classId: "12-B", no: "1204", alan: "Sayısal", login: false },
    { name: "Ece Koç", classId: "12-B", no: "1205", alan: "Eşit Ağırlık", login: false },
  ];
  const studentIds = {};
  for (const s of studentDefs) {
    const { data, error } = await admin
      .from("students")
      .insert({
        school_id: schoolId,
        class_id: classIds[s.classId],
        name: s.name,
        school_no: s.no,
        alan: s.alan,
        tel: "0555 000 00 00",
        veli: `${s.name.split(" ")[0]} Velisi`,
        veli_tel: "0555 111 11 11",
      })
      .select("id")
      .single();
    if (error) throw new Error(`student ${s.name}: ${error.message}`);
    studentIds[s.name] = data.id;

    if (s.login) {
      const pw = genPassword();
      const { data: authUser, error: authErr } = await admin.auth.admin.createUser({
        email: `${s.no}@demotest-ogrenci.com`,
        password: pw,
        email_confirm: true,
      });
      if (authErr) {
        console.error(`öğrenci hesabı oluşturulamadı (${s.name}): ${authErr.message}`);
      } else {
        await admin.from("students").update({ auth_user_id: authUser.user.id }).eq("id", data.id);
        accounts.push({ email: `${s.no}@demotest-ogrenci.com`, password: pw, role: "ogrenci", name: s.name });
      }
    }
  }
  console.log(`öğrenciler: ${studentDefs.length} kayıt (3'ünde giriş hesabı var)`);

  // 5) Denemeler + sonuçlar
  const examDefs = [
    { name: "TYT Deneme 1", type: "TYT", daysAgo: 20 },
    { name: "AYT Deneme 1", type: "AYT", daysAgo: 10 },
  ];
  const examIds = {};
  for (const e of examDefs) {
    const date = new Date();
    date.setDate(date.getDate() - e.daysAgo);
    const { data, error } = await admin
      .from("exams")
      .insert({ school_id: schoolId, academic_year_id: yearId, name: e.name, date: isoDate(date), type: e.type })
      .select("id")
      .single();
    if (error) throw new Error(`exam ${e.name}: ${error.message}`);
    examIds[e.name] = data.id;
    await admin.from("exam_classes").insert(
      classNames.map((c) => ({ exam_id: data.id, class_id: classIds[c] }))
    );

    const resultRows = studentDefs.map((s) => ({
      exam_id: data.id,
      student_id: studentIds[s.name],
      turkce: Math.round(5 + Math.random() * 30),
      matematik: Math.round(5 + Math.random() * 30),
      sosyal: Math.round(5 + Math.random() * 15),
      fen: Math.round(5 + Math.random() * 15),
    }));
    await admin.from("exam_results").insert(resultRows);
  }
  console.log("denemeler: TYT Deneme 1, AYT Deneme 1 + tüm öğrenciler için sonuç");

  // Karne (birkaç öğrenci için) — Sınıf Defteri / zayıf-güçlü konu widget'ı için
  const karneOgrenciler = ["Ahmet Yılmaz", "Zeynep Kaya", "Ayşe Arslan"];
  for (const name of karneOgrenciler) {
    const { data: karne, error: karneErr } = await admin
      .from("karne_records")
      .insert({ school_id: schoolId, exam_id: examIds["TYT Deneme 1"], student_id: studentIds[name], puan: 320 + Math.random() * 100, genel_sira: Math.ceil(Math.random() * 500) })
      .select("id")
      .single();
    if (karneErr) { console.error("karne_records:", karneErr.message); continue; }
    await admin.from("karne_topics").insert([
      { karne_record_id: karne.id, ders: "Matematik", konu: "Trigonometri", basari: 34 },
      { karne_record_id: karne.id, ders: "Matematik", konu: "Fonksiyonlar", basari: 78 },
      { karne_record_id: karne.id, ders: "Fizik", konu: "Elektrik", basari: 45 },
      { karne_record_id: karne.id, ders: "Türkçe", konu: "Paragraf", basari: 82 },
    ]);
  }
  console.log("karne: 3 öğrenci için karne + konu analizi");

  // 6) Yazılılar
  const yaziliRows = [
    { student: "Ahmet Yılmaz", lesson: "Matematik", type: "1. Yazılı", score: 78 },
    { student: "Zeynep Kaya", lesson: "Matematik", type: "1. Yazılı", score: 92 },
    { student: "Ayşe Arslan", lesson: "Fizik", type: "1. Yazılı", score: 65 },
  ];
  for (const y of yaziliRows) {
    const { error } = await admin.from("written_exams").insert({
      school_id: schoolId,
      academic_year_id: yearId,
      student_id: studentIds[y.student],
      lesson: y.lesson,
      exam_type: y.type,
      date: isoDate(new Date()),
      score: y.score,
      created_by: matematikId,
    });
    if (error) console.error("written_exams:", error.message);
  }
  console.log(`yazılılar: ${yaziliRows.length} kayıt`);

  // 7) Ödevler (sınıfa + öğrenciye özel, karışık tamamlanma durumu)
  const { data: hw1, error: hw1Err } = await admin
    .from("homeworks")
    .insert({
      school_id: schoolId,
      academic_year_id: yearId,
      title: "Trigonometri Test Seti",
      lesson: "Matematik",
      class_id: classIds["11-A"],
      due_date: isoDate(new Date(Date.now() + 3 * 86400000)),
      type: "class",
      created_by: matematikId,
    })
    .select("id")
    .single();
  if (hw1Err) throw new Error(`homework: ${hw1Err.message}`);
  const sinif11A = studentDefs.filter((s) => s.classId === "11-A").map((s) => studentIds[s.name]);
  await admin.from("homework_students").insert(sinif11A.map((student_id) => ({ homework_id: hw1.id, student_id })));
  await admin.from("homework_progress").insert(
    sinif11A.map((student_id, i) => ({ homework_id: hw1.id, student_id, done: i % 2 === 0 }))
  );
  console.log("ödevler: 1 sınıf ödevi (11-A, karışık tamamlanma durumu)");

  // 8) Etütler — biri TAM ŞU AN devam ediyor (canlı yoklama testi için)
  const now = new Date();
  const etutStart = new Date(now.getTime() - 5 * 60000);
  const etutEnd = new Date(now.getTime() + 40 * 60000);
  const { data: liveEtut, error: liveEtutErr } = await admin
    .from("etuts")
    .insert({
      school_id: schoolId,
      academic_year_id: yearId,
      date: isoDate(now),
      start_time: hhmm(etutStart),
      end_time: hhmm(etutEnd),
      teacher_id: matematikId,
      lesson: "Matematik",
      topic: "Türev - Ekstremum Problemleri",
      assign_type: "classes",
      status: "planlandi",
    })
    .select("id")
    .single();
  if (liveEtutErr) throw new Error(`etut: ${liveEtutErr.message}`);
  await admin.from("etut_classes").insert({ etut_id: liveEtut.id, class_id: classIds["11-A"] });
  console.log(`etütler: 1 tanesi ŞU AN devam ediyor (${hhmm(etutStart)}-${hhmm(etutEnd)}, Matematik hocası, 11-A)`);

  const gelecekEtut = new Date(now.getTime() + 3 * 86400000);
  await admin.from("etuts").insert({
    school_id: schoolId,
    academic_year_id: yearId,
    date: isoDate(gelecekEtut),
    start_time: "15:00",
    end_time: "16:00",
    teacher_id: fizikId,
    lesson: "Fizik",
    topic: "Elektrik ve Manyetizma Tekrar",
    assign_type: "classes",
    status: "planlandi",
  });

  // 9) Görüşme Notları — rehber ve yönetici karışık (RLS "sadece kendi notu" testi için)
  await admin.from("gorusme_notlari").insert([
    {
      school_id: schoolId,
      academic_year_id: yearId,
      student_id: studentIds["Ahmet Yılmaz"],
      date: isoDate(new Date()),
      type: "Veli Görüşmesi",
      text: "Veli ile sınav kaygısı üzerine görüşüldü, haftalık takip planlandı.",
      created_by: rehberId,
      created_by_name: "Elif Rehber",
    },
    {
      school_id: schoolId,
      academic_year_id: yearId,
      student_id: studentIds["Zeynep Kaya"],
      date: isoDate(new Date()),
      type: "Akademik Görüşme",
      text: "Matematik motivasyonu düşük, ek etüt önerildi.",
      created_by: rehberId,
      created_by_name: "Elif Rehber",
    },
    {
      school_id: schoolId,
      academic_year_id: yearId,
      student_id: studentIds["Ayşe Arslan"],
      date: isoDate(new Date()),
      type: "Genel Görüşme",
      text: "Yönetici tarafından girilen genel durum notu.",
      created_by: yoneticiId,
      created_by_name: "Deniz Yönetici",
    },
  ]);
  console.log("görüşme notları: 3 kayıt (2 rehber, 1 yönetici — RLS 'sadece kendi notu' testi için)");

  // 10) Ders saatleri + Ders Programı (bugün için canlı "Derse Başla" testi)
  const periods = [
    { label: "1. Ders", start: "08:30", end: "09:15" },
    { label: "2. Ders", start: "09:25", end: "10:10" },
    { label: "3. Ders", start: "10:20", end: "11:05" },
  ];
  const periodIds = [];
  for (let i = 0; i < periods.length; i++) {
    const { data, error } = await admin
      .from("lesson_hours")
      .insert({ school_id: schoolId, label: periods[i].label, start_time: periods[i].start, end_time: periods[i].end, sort_order: i })
      .select("id")
      .single();
    if (error) throw new Error(`lesson_hours: ${error.message}`);
    periodIds.push(data.id);
  }

  const gun = todayGunAdi();
  if (gun) {
    // Bugünün ilk periyodunu "şu an" ile örtüşecek şekilde ayarla ki
    // DersBaslangicPaneli'nin "Derse Başla" pop-up'ı hemen tetiklenebilsin.
    const nowMinus = new Date(now.getTime() - 10 * 60000);
    const nowPlus = new Date(now.getTime() + 30 * 60000);
    await admin.from("lesson_hours").update({ start_time: hhmm(nowMinus), end_time: hhmm(nowPlus) }).eq("id", periodIds[0]);

    const { error: dpErr } = await admin.from("ders_programi").insert({
      school_id: schoolId,
      class_id: classIds["11-A"],
      day: gun,
      period_id: periodIds[0],
      lesson_name: "Matematik",
      teacher_id: matematikId,
    });
    if (dpErr) console.error("ders_programi (canlı):", dpErr.message);

    await admin.from("ders_programi").insert({
      school_id: schoolId,
      class_id: classIds["12-B"],
      day: gun,
      period_id: periodIds[1],
      lesson_name: "Fizik",
      teacher_id: fizikId,
    });
    console.log(`ders programı: bugün (${gun}) için 1. ders saati ŞU AN aralığına ayarlandı — Genel Bakış'ta "Derse Başla" pop-up'ı hemen görünecek`);
  } else {
    console.log("ders programı: bugün Pazar olduğu için canlı 'Derse Başla' testi atlandı (sistemde Pazar dersi yok) — yine de hafta içi günler için örnek slotlar ekleniyor");
    await admin.from("ders_programi").insert({
      school_id: schoolId,
      class_id: classIds["11-A"],
      day: "Pazartesi",
      period_id: periodIds[0],
      lesson_name: "Matematik",
      teacher_id: matematikId,
    });
  }

  // Geçmiş bir gün için tamamlanmış ders oturumu + devamsızlık (Sınıf Defteri dolu görünsün diye)
  const { data: slot11A } = await admin.from("ders_programi").select("id").eq("class_id", classIds["11-A"]).limit(1).single();
  const gecenGun = new Date(now.getTime() - 2 * 86400000);
  if (slot11A) {
    const { data: oturum, error: oturumErr } = await admin
      .from("ders_oturumlari")
      .insert({
        school_id: schoolId,
        academic_year_id: yearId,
        slot_id: slot11A.id,
        date: isoDate(gecenGun),
        class_id: classIds["11-A"],
        lesson: "Matematik",
        teacher_id: matematikId,
        teacher_name: "Mustafa Hoca",
        topic: "Türev - Temel Kavramlar",
      })
      .select("id")
      .single();
    if (!oturumErr) {
      await admin.from("devamsizlik").insert({
        school_id: schoolId,
        academic_year_id: yearId,
        oturum_id: oturum.id,
        slot_id: slot11A.id,
        date: isoDate(gecenGun),
        class_id: classIds["11-A"],
        lesson: "Matematik",
        student_id: studentIds["Ali Çelik"],
        student_name: "Ali Çelik",
        teacher_id: matematikId,
        teacher_name: "Mustafa Hoca",
      });
      console.log("sınıf defteri / devamsızlık: geçmiş bir ders kaydı + 1 devamsızlık örneği eklendi");
    } else {
      console.error("ders_oturumlari:", oturumErr.message);
    }
  }

  // 11) Çalışma Programı (bu haftanın pazartesisi)
  const monday = new Date(now);
  const diffToMonday = (monday.getDay() === 0 ? -6 : 1) - monday.getDay();
  monday.setDate(monday.getDate() + diffToMonday);
  await admin.from("ogrenci_calisma_programi").insert({
    school_id: schoolId,
    student_id: studentIds["Ahmet Yılmaz"],
    academic_year_id: yearId,
    week_start: isoDate(monday),
    cells: {
      "Pazartesi_TYT Matematik": "20 soru çöz",
      "Salı_TYT Fizik": "Elektrik konu tekrarı",
      "Çarşamba_AYT Matematik": "Türev testi",
    },
  });
  console.log("çalışma programı: Ahmet Yılmaz için bu haftaya örnek program eklendi");

  // 12) Ayarlar
  await admin.from("settings").insert({
    school_id: schoolId,
    kurum_adi: SCHOOL_NAME,
    adres: "Çankaya / Ankara",
    telefon: "0312 555 44 33",
    eposta: "info@demotest.com",
    egitim_yili: YEAR_LABEL,
  });

  console.log("\n=== TÜM HESAPLAR ===\n");
  for (const a of accounts) {
    console.log(`${a.role.padEnd(10)} ${a.name.padEnd(18)} ${a.email.padEnd(32)} / ${a.password}`);
  }
  console.log("\nSeed tamamlandı — bu bilgilerle /login üzerinden giriş yapabilirsin.");
}

main().catch((err) => {
  console.error("\nSeed script hata ile durdu:", err);
  process.exit(1);
});
