-- Dershane DB migration: initial schema
-- Corresponds to supabase/SCHEMA_PLAN.md (approved).
-- RLS is enabled on every tenant table with NO policies yet (deny-by-default
-- for anon/authenticated; service_role bypasses RLS for migration scripts).
-- Aşama 4 adds the actual policies.

-- ============================================================
-- 1. Kimlik & Kiracı (Tenant) Katmanı
-- ============================================================

create table plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric not null default 0,
  description text,
  recommended boolean not null default false,
  student_limit int null,
  created_at timestamptz not null default now()
);

create table schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan_id uuid references plans(id),
  sub_start date,
  sub_end date,
  status text not null default 'pending' check (status in ('active','pending','expired')),
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid references schools(id),
  name text not null,
  role text not null check (role in ('super_admin','yonetici','rehber','ogretmen')),
  branch text,
  phone text,
  is_owner boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_profiles_school on profiles(school_id);

create table permission_overrides (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  feature_key text not null check (feature_key in (
    'panel','denemeler','denemeYukle','yazililar','odevler','etutler',
    'dersProgrami','siniflar','ogrenciProfil','gorusmeNotlari',
    'ogretmenler','ayarlar','yeniDonem'
  )),
  access_level text not null check (access_level in ('none','own','view','full')),
  unique (profile_id, feature_key)
);

-- ============================================================
-- 2. Kadro (yıldan bağımsız)
-- ============================================================

create table classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  name text not null,
  deleted_at timestamptz
);
create index idx_classes_school on classes(school_id);

create table teacher_classes (
  profile_id uuid not null references profiles(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  primary key (profile_id, class_id)
);

create table students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  class_id uuid references classes(id),
  name text not null,
  school_no text,
  tc text,
  tel text,
  veli text,
  veli_tel text,
  email text,
  address text,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_students_school on students(school_id);
create index idx_students_class on students(class_id);

-- ============================================================
-- 3. Dönem/Yıl
-- ============================================================

create table academic_years (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  label text not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (school_id, label)
);
create index idx_academic_years_school on academic_years(school_id);

-- ============================================================
-- 4. Denemeler / Sınav Sonuçları
-- ============================================================

create table exams (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  academic_year_id uuid not null references academic_years(id),
  name text not null,
  date date not null,
  type text not null check (type in ('TYT','AYT')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  exam_pdf_path text
);
create index idx_exams_school_year on exams(school_id, academic_year_id);

create table exam_classes (
  exam_id uuid not null references exams(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  primary key (exam_id, class_id)
);

create table exam_results (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references exams(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  turkce numeric not null default 0,
  matematik numeric not null default 0,
  sosyal numeric not null default 0,
  fen numeric not null default 0,
  unique (exam_id, student_id)
);
create index idx_exam_results_student on exam_results(student_id);

-- ============================================================
-- 5. Yazılılar / Ödevler / Etütler
-- ============================================================

create table lessons (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  name text not null,
  unique (school_id, name)
);

create table written_exams (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  academic_year_id uuid not null references academic_years(id),
  student_id uuid not null references students(id) on delete cascade,
  lesson text not null,
  exam_type text not null,
  date date not null,
  score numeric not null,
  description text,
  created_by uuid references profiles(id),
  deleted_at timestamptz
);
create index idx_written_exams_student on written_exams(student_id);
create index idx_written_exams_school_year on written_exams(school_id, academic_year_id);

create table homeworks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  academic_year_id uuid not null references academic_years(id),
  title text not null,
  lesson text,
  class_id uuid references classes(id),
  due_date date,
  type text not null check (type in ('class','student')),
  description text,
  created_by uuid references profiles(id),
  deleted_at timestamptz
);
create index idx_homeworks_school_year on homeworks(school_id, academic_year_id);

create table homework_students (
  homework_id uuid not null references homeworks(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  primary key (homework_id, student_id)
);

create table homework_progress (
  homework_id uuid not null references homeworks(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  done boolean not null default false,
  primary key (homework_id, student_id)
);

create table etuts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  academic_year_id uuid not null references academic_years(id),
  date date not null,
  start_time time not null,
  end_time time not null,
  teacher_id uuid not null references profiles(id),
  lesson text,
  topic text,
  assign_type text not null check (assign_type in ('classes','students')),
  status text not null check (status in ('planlandi','yapildi','iptal','ertelendi')),
  note text,
  deleted_at timestamptz
);
create index idx_etuts_school_year on etuts(school_id, academic_year_id);
create index idx_etuts_teacher on etuts(teacher_id);

create table etut_classes (
  etut_id uuid not null references etuts(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  primary key (etut_id, class_id)
);

create table etut_students (
  etut_id uuid not null references etuts(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  primary key (etut_id, student_id)
);

-- ============================================================
-- 6. Görüşme Notları
-- ============================================================

create table gorusme_notlari (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  academic_year_id uuid not null references academic_years(id),
  student_id uuid not null references students(id) on delete cascade,
  date date not null,
  type text not null,
  text text not null,
  created_by uuid references profiles(id),
  created_by_name text,
  deleted_at timestamptz
);
create index idx_gorusme_notlari_student on gorusme_notlari(student_id);
create index idx_gorusme_notlari_school_year on gorusme_notlari(school_id, academic_year_id);

-- ============================================================
-- 7. Ders Programı / Oturumlar / Devamsızlık
-- ============================================================

create table lesson_hours (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  label text not null,
  start_time time not null,
  end_time time not null,
  sort_order int not null default 0
);
create index idx_lesson_hours_school on lesson_hours(school_id);

create table ders_programi (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  class_id uuid not null references classes(id),
  day text not null check (day in ('Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi')),
  period_id uuid not null references lesson_hours(id),
  lesson_name text,
  teacher_id uuid references profiles(id),
  deleted_at timestamptz
);
create unique index uq_ders_programi_slot
  on ders_programi(class_id, day, period_id) where deleted_at is null;
create index idx_ders_programi_school on ders_programi(school_id);
create index idx_ders_programi_teacher on ders_programi(teacher_id);

create table ders_oturumlari (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  academic_year_id uuid not null references academic_years(id),
  slot_id uuid not null references ders_programi(id),
  date date not null,
  class_id uuid not null references classes(id),
  lesson text,
  teacher_id uuid references profiles(id),
  teacher_name text,
  topic text,
  deleted_at timestamptz
);
create index idx_ders_oturumlari_slot on ders_oturumlari(slot_id);
create index idx_ders_oturumlari_class on ders_oturumlari(class_id);
create index idx_ders_oturumlari_school_year on ders_oturumlari(school_id, academic_year_id);

create table devamsizlik (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  academic_year_id uuid not null references academic_years(id),
  oturum_id uuid not null references ders_oturumlari(id),
  slot_id uuid not null references ders_programi(id),
  date date not null,
  class_id uuid not null references classes(id),
  lesson text,
  student_id uuid not null references students(id),
  student_name text,
  teacher_id uuid references profiles(id),
  teacher_name text,
  deleted_at timestamptz
);
create index idx_devamsizlik_student on devamsizlik(student_id);
create index idx_devamsizlik_class on devamsizlik(class_id);
create index idx_devamsizlik_school_year on devamsizlik(school_id, academic_year_id);

-- ============================================================
-- 8. Karne
-- ============================================================

create table karne_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  exam_id uuid not null references exams(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  file_name text,
  pdf_storage_path text,
  puan numeric,
  genel_sira int,
  deleted_at timestamptz
);
create index idx_karne_records_exam on karne_records(exam_id);
create index idx_karne_records_student on karne_records(student_id);

create table karne_topics (
  id uuid primary key default gen_random_uuid(),
  karne_record_id uuid not null references karne_records(id) on delete cascade,
  ders text,
  konu text,
  basari numeric
);

-- ============================================================
-- 9. Ayarlar / Şablonlar / Diğer
-- ============================================================

create table settings (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null unique references schools(id),
  kurum_adi text,
  adres text,
  telefon text,
  eposta text,
  web text,
  egitim_yili text,
  donem_baslangic text,
  donem_bitis text,
  tema text,
  dil text,
  logo_path text
);

create table import_templates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id),
  signature text not null,
  label text not null,
  mapping jsonb not null,
  created_at timestamptz not null default now()
);
create index idx_import_templates_school on import_templates(school_id);

create table contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- RLS: enable on every tenant table, no policies yet (deny-by-default).
-- Aşama 4 adds precise policies; service_role key bypasses RLS entirely
-- for server-side migration/admin scripts in the meantime.
-- ============================================================

alter table plans enable row level security;
alter table schools enable row level security;
alter table profiles enable row level security;
alter table permission_overrides enable row level security;
alter table classes enable row level security;
alter table teacher_classes enable row level security;
alter table students enable row level security;
alter table academic_years enable row level security;
alter table exams enable row level security;
alter table exam_classes enable row level security;
alter table exam_results enable row level security;
alter table lessons enable row level security;
alter table written_exams enable row level security;
alter table homeworks enable row level security;
alter table homework_students enable row level security;
alter table homework_progress enable row level security;
alter table etuts enable row level security;
alter table etut_classes enable row level security;
alter table etut_students enable row level security;
alter table gorusme_notlari enable row level security;
alter table lesson_hours enable row level security;
alter table ders_programi enable row level security;
alter table ders_oturumlari enable row level security;
alter table devamsizlik enable row level security;
alter table karne_records enable row level security;
alter table karne_topics enable row level security;
alter table settings enable row level security;
alter table import_templates enable row level security;
alter table contact_messages enable row level security;
