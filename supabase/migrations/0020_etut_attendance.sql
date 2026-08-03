-- Etüt yoklaması: planlanan bir etüdün giriş saati geldiğinde öğretmene
-- (ders saatindeki gibi) bir yoklama paneli açılabilmesi, hangi öğrencilerin
-- gelip gelmediğinin etüt listesinden ve öğrenci profilinden görülebilmesi
-- için öğrenci bazlı yoklama tablosu.

create table etut_attendance (
  id uuid primary key default gen_random_uuid(),
  etut_id uuid not null references etuts(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  attended boolean not null,
  recorded_at timestamptz not null default now(),
  unique (etut_id, student_id)
);
create index idx_etut_attendance_etut on etut_attendance(etut_id);
create index idx_etut_attendance_student on etut_attendance(student_id);

alter table etut_attendance enable row level security;

-- 0004_content_rls.sql'deki etuts_select/etuts_modify ile aynı kapsam
-- mantığı: 'etutler' feature'ı üzerinden view/full/own(kendi etüdü).
create policy etut_attendance_select on etut_attendance for select using (
  exists (
    select 1 from etuts e
    where e.id = etut_attendance.etut_id
      and e.school_id = current_school()
      and (
        get_access('etutler') in ('view','full')
        or (get_access('etutler') = 'own' and e.teacher_id = auth.uid())
      )
  )
);
create policy etut_attendance_modify on etut_attendance for all using (
  exists (
    select 1 from etuts e
    where e.id = etut_attendance.etut_id
      and e.school_id = current_school()
      and (
        get_access('etutler') = 'full'
        or (get_access('etutler') = 'own' and e.teacher_id = auth.uid())
      )
  )
);

create policy etut_attendance_select_super_admin on etut_attendance for select using (is_super_admin());

-- Öğrenci kendi yoklama durumunu görebilmeli (bkz. 0016/0017 — auth_user_id
-- üzerinden students'a bağlanan aynı desen). etuts tablosuna geri referans
-- vermediği için 0016/0017'deki döngüsel RLS sorununu tekrar etmiyor.
create policy etut_attendance_select_own_student on etut_attendance for select using (
  student_id = (select id from students where auth_user_id = auth.uid())
);
