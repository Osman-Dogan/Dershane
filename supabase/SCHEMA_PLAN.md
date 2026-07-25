# Postgres Şema Planı — localStorage → Supabase Geçişi

Bu belge, Aşama 1 (Şema Tasarımı ve Onay) çıktısıdır. Onaydan önce hiçbir uygulama
kodu değiştirilmeyecek. Kaynak: `lib/*.ts` ve `app/**` üzerinde yapılan tam veri
envanteri taraması (bkz. konuşma geçmişi).

Kararlar (kullanıcı onaylı):
- **Çok-kiracılı (multi-tenant)** yapı kuruluyor — her operasyonel tablo `school_id` taşıyacak.
- Tüm şifreler Supabase Auth'a geçerken **sıfırlanacak** (plaintext taşınmayacak).
- `/admin` sayfasındaki yetkilendirme açığı bu kapsamda kapatılacak (Aşama 2/4).
- Soft-delete tüm tablolarda **`deleted_at timestamptz null`** ile standardize ediliyor (şu an sadece 4 domain'de vardı).

---

## 1. Kimlik & Kiracı (Tenant) Katmanı

```sql
-- SaaS abonelik planları (tenant'tan bağımsız, katalog)
plans (
  id uuid pk, name text, price numeric, description text,
  recommended boolean default false, student_limit int null,
  created_at timestamptz default now()
)

-- Her satır = bir dershane (tenant). Eski Subscriber + "okul" kavramı birleşti.
schools (
  id uuid pk default gen_random_uuid(),
  name text not null,                          -- kurum adı
  plan_id uuid references plans(id),
  sub_start date, sub_end date,
  status text check (status in ('active','pending','expired')) default 'pending',
  created_at timestamptz default now()
)

-- auth.users (Supabase Auth) ile 1:1. Uygulamadaki TÜM insan hesapları burada:
-- SaaS admin, yönetici (okul sahibi), rehber, öğretmen.
profiles (
  id uuid pk references auth.users(id) on delete cascade,
  school_id uuid references schools(id),        -- super_admin için NULL
  name text not null,
  role text check (role in ('super_admin','yonetici','rehber','ogretmen')) not null,
  branch text null,                             -- öğretmen branşı
  phone text null,
  is_owner boolean default false,               -- eski "subscriber login" ayrımı
  deleted_at timestamptz null,
  created_at timestamptz default now()
)

-- Teacher.overrides embedded object -> normalize edilmiş satırlar
permission_overrides (
  id uuid pk, profile_id uuid references profiles(id) on delete cascade,
  feature_key text not null,                    -- FeatureKey union (13 değer, CHECK ile kısıtlı)
  access_level text check (access_level in ('none','own','view','full')) not null,
  unique (profile_id, feature_key)
)

-- Teacher.classIds embedded array -> join table
teacher_classes (
  profile_id uuid references profiles(id) on delete cascade,
  class_id uuid references classes(id) on delete cascade,
  primary key (profile_id, class_id)
)
```

`ROLE_DEFAULTS` (rol bazlı varsayılan erişim matrisi) veritabanına taşınmıyor —
mevcut kodda olduğu gibi bir sabit config kalıyor (RLS fonksiyonu içinde
referans alınacak), çünkü ürün mantığının parçası, kullanıcı verisi değil.

## 2. Dönem/Yıl

```sql
academic_years (
  id uuid pk, school_id uuid references schools(id),
  label text not null,                          -- "2025-2026"
  is_active boolean default false,
  created_at timestamptz default now(),
  unique (school_id, label)
)
```
Tüm yıl-bazlı tablolar (`dershane-*-${year}` deseni) artık `academic_year_id` FK
kolonu taşıyacak — ayrı JSON blob/tablo yok. "Yeni dönem" = yeni satır eklemek,
eski dönem verisi olduğu gibi erişilebilir kalır (mevcut davranışla birebir aynı).

## 3. Kadro (Yıldan Bağımsız)

```sql
classes (
  id uuid pk, school_id uuid references schools(id),
  name text not null, deleted_at timestamptz null
)

students (
  id uuid pk, school_id uuid references schools(id),
  class_id uuid references classes(id),
  name text not null, school_no text, tc text, tel text,
  veli text, veli_tel text, email text, address text,
  deleted_at timestamptz null, created_at timestamptz default now()
)
```
Üç paralel override/patch haritası (`STUDENT_OVERRIDES_KEY`, `CLASS_OVERRIDES_KEY`,
seed+extra ayrımı) kalkıyor — tek gerçek `students`/`classes` tablosu, normal
UPDATE ile düzenleniyor.

## 4. Denemeler / Sınav Sonuçları

```sql
exams (
  id uuid pk, school_id uuid, academic_year_id uuid references academic_years(id),
  name text, date date, type text check (type in ('TYT','AYT')),
  deleted_at timestamptz null, created_at timestamptz default now()
)
exam_classes (exam_id uuid, class_id uuid, primary key (exam_id, class_id))
exam_results (
  id uuid pk, exam_id uuid references exams(id), student_id uuid references students(id),
  turkce numeric, matematik numeric, sosyal numeric, fen numeric,
  unique (exam_id, student_id)
)
```

## 5. Yazılılar / Ödevler / Etütler

```sql
lessons (id uuid pk, school_id uuid, name text, unique(school_id, name))  -- ders kataloğu

written_exams (
  id uuid pk, school_id uuid, academic_year_id uuid, student_id uuid references students(id),
  lesson text, exam_type text, date date, score numeric, description text,
  created_by uuid references profiles(id) null, deleted_at timestamptz null
)

homeworks (
  id uuid pk, school_id uuid, academic_year_id uuid, title text, lesson text,
  class_id uuid references classes(id) null, due_date date,
  type text check (type in ('class','student')), description text,
  created_by uuid references profiles(id) null, deleted_at timestamptz null
)
homework_students (homework_id uuid, student_id uuid, primary key (homework_id, student_id))
homework_progress (homework_id uuid, student_id uuid, done boolean default false,
  primary key (homework_id, student_id))
-- not: studentIds dizisi artık gereksiz, homework_progress'in key'leri onun yerini alıyor

etuts (
  id uuid pk, school_id uuid, academic_year_id uuid, date date,
  start_time time, end_time time, teacher_id uuid references profiles(id),
  lesson text, topic text, assign_type text check (assign_type in ('classes','students')),
  status text check (status in ('planlandi','yapildi','iptal','ertelendi')),
  note text, deleted_at timestamptz null
)
etut_classes (etut_id uuid, class_id uuid, primary key (etut_id, class_id))
etut_students (etut_id uuid, student_id uuid, primary key (etut_id, student_id))
```

## 6. Görüşme Notları

```sql
gorusme_notlari (
  id uuid pk, school_id uuid, academic_year_id uuid, student_id uuid references students(id),
  date date, type text, text text,
  created_by uuid references profiles(id) null,
  created_by_name text,                         -- mevcut denormalize snapshot korunuyor
  deleted_at timestamptz null
)
```

## 7. Ders Programı / Oturumlar / Devamsızlık

```sql
lesson_hours (id uuid pk, school_id uuid, label text, start_time time, end_time time, sort_order int)

ders_programi (
  id uuid pk, school_id uuid, class_id uuid references classes(id),
  day text check (day in ('Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi')),
  period_id uuid references lesson_hours(id), lesson_name text,
  teacher_id uuid references profiles(id) null,
  deleted_at timestamptz null,
  unique (class_id, day, period_id)             -- deleted_at null olanlar için (partial unique index)
)

ders_oturumlari (
  id uuid pk, school_id uuid, academic_year_id uuid,
  slot_id uuid references ders_programi(id), date date, class_id uuid references classes(id),
  lesson text, teacher_id uuid references profiles(id) null, teacher_name text,
  topic text null, deleted_at timestamptz null
)

devamsizlik (
  id uuid pk, school_id uuid, academic_year_id uuid,
  oturum_id uuid references ders_oturumlari(id), slot_id uuid references ders_programi(id),
  date date, class_id uuid references classes(id), lesson text,
  student_id uuid references students(id), student_name text,
  teacher_id uuid references profiles(id) null, teacher_name text,
  deleted_at timestamptz null
)
```

## 8. Karne + Dosyalar (Supabase Storage)

```sql
karne_records (
  id uuid pk, school_id uuid, exam_id uuid references exams(id),
  student_id uuid references students(id), file_name text,
  puan numeric null, genel_sira int null, deleted_at timestamptz null
)
karne_topics (id uuid pk, karne_record_id uuid references karne_records(id) on delete cascade,
  ders text, konu text, basari numeric)
```
IndexedDB'deki PDF blob'ları → **Supabase Storage** bucket'larına (`exam-pdfs`,
`karne-pdfs`), metadata (`storage_path`) `exams`/`karne_records` tablolarında
bir kolon olarak tutulur; ayrı `exam_files` tablosuna gerek yok.

## 9. Ayarlar / Şablonlar / Diğer

```sql
settings (id uuid pk, school_id uuid unique references schools(id),
  kurum_adi text, adres text, telefon text, eposta text, web text,
  egitim_yili text, donem_baslangic text, donem_bitis text,
  tema text, dil text, logo_path text)

import_templates (id uuid pk, school_id uuid, signature text, label text,
  mapping jsonb, created_at timestamptz default now())

contact_messages (id uuid pk, name text, email text, message text,
  created_at timestamptz default now())   -- tenant'sız, herkese açık pazarlama formu
```

**Kaldırılanlar:** `yedekleme` mekanizması tamamen düşüyor (Supabase'in kendi
point-in-time recovery / pg_dump'ı gerçek yedekleme sağlıyor — bkz. Aşama 6).
Ders-popup-dismissed gibi saf UI state'ler DB'ye taşınmıyor, client-side kalıyor.

---

## RLS Stratejisi (Aşama 4'te uygulanacak, burada sadece prensip)

- Her tenant tablosunda `school_id = (select school_id from profiles where id = auth.uid())` temel politikası.
- `get_access(feature_key)` adında bir Postgres fonksiyonu, mevcut `getAccess()`
  mantığını (`ROLE_DEFAULTS` + `permission_overrides`) birebir SQL'e çevirir;
  RLS politikaları bu fonksiyonu çağırarak `none/own/view/full` kararını verir.
- `own` seviyesinde ek olarak `teacher_classes` + `ders_programi.teacher_id`
  birleşiminden türeyen sınıf/öğrenci kapsamı (`getScopedClassIds`/`getScopedStudentIds`
  eşdeğeri) satır bazında filtrelenir.
- `super_admin` destek amaçlı tüm okulların tüm verisine erişebilir (onaylandı) —
  her tenant tablosunun RLS politikasına `profiles.role = 'super_admin'` istisnası eklenir,
  ör. `USING (school_id = current_school() OR current_role() = 'super_admin')`.
- Tüm ID'ler `uuid` (Supabase idiomatic) — mevcut kodda `number` id kullanılıyordu, bu client tarafında tip değişikliği gerektirecek (Aşama 3'ün parçası).

---

## Durum: ONAYLANDI — Aşama 2'ye geçiliyor
