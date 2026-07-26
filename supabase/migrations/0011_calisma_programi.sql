-- Öğrenci Çalışma Programı özelliği: öğrencilere "alan" (Sayısal/Eşit Ağırlık/
-- Sözel) bilgisi eklenir, haftalık program kayıtları için yeni bir tablo açılır.

alter table students
  add column if not exists alan text check (alan in ('Sayısal', 'Eşit Ağırlık', 'Sözel'));

create table if not exists ogrenci_calisma_programi (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  academic_year_id uuid references academic_years(id) on delete set null,
  week_start date not null,
  cells jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (student_id, week_start)
);

create index if not exists idx_ocp_student on ogrenci_calisma_programi(student_id);
create index if not exists idx_ocp_school on ogrenci_calisma_programi(school_id);

alter table ogrenci_calisma_programi enable row level security;

-- Okuma: "ogrenciProfil" özelliğine erişimi olan herkes (own/view/full) kendi
-- kapsamındaki öğrencilerin programını görebilir — profil kartı salt-okunur
-- olarak öğretmene de gösterilecek (prompt §7).
create policy ocp_select on ogrenci_calisma_programi for select
  using (
    school_id = current_school()
    and get_access('ogrenciProfil') in ('own', 'view', 'full')
    and (
      get_access('ogrenciProfil') <> 'own'
      or student_id in (select scoped_student_ids())
    )
  );

-- Yazma: yalnızca rehber öğretmen ve yönetici (prompt §7 — öğretmen bu araca
-- hiç erişemez). rehber'in ogrenciProfil seviyesi "view" (salt okunur) olduğu
-- için burada get_access() yerine doğrudan role bazlı kontrol kullanılıyor.
create policy ocp_modify on ogrenci_calisma_programi for all
  using (school_id = current_school() and current_role_name() in ('rehber', 'yonetici'))
  with check (school_id = current_school() and current_role_name() in ('rehber', 'yonetici'));

create policy ocp_select_super_admin on ogrenci_calisma_programi for select
  using (is_super_admin());
