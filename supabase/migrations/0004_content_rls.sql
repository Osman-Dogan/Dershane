-- Aşama 3: içerik tabloları için RLS politikaları.
-- Strateji (bkz. supabase/SCHEMA_PLAN.md "RLS Stratejisi"):
--   - current_school() / current_role(): auth.uid() -> profiles satırından
--     school_id / role okuyan yardımcı fonksiyonlar (SECURITY DEFINER,
--     0003'teki is_super_admin() ile aynı desen — kendi kendine referans
--     veren politikalarda sonsuz özyineleme olmasın diye).
--   - get_access(feature_key): lib/permissions.ts ROLE_DEFAULTS +
--     permission_overrides mantığının birebir SQL karşılığı.
--   - own seviyesinde ek olarak teacher_classes + ders_programi.teacher_id
--     birleşiminden türeyen sınıf/öğrenci kapsamı satır bazında filtrelenir.
--   - super_admin tüm okulların tüm verisine erişir.

-- ============================================================
-- Yardımcı fonksiyonlar
-- ============================================================

create or replace function current_school()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select school_id from profiles where id = auth.uid();
$$;

create or replace function current_role_name()
returns text
language sql
security definer
set search_path = public
stable
as $$
  select role from profiles where id = auth.uid();
$$;

-- lib/permissions.ts ROLE_DEFAULTS ile birebir aynı olmalı.
create or replace function role_default_access(p_role text, p_feature text)
returns text
language sql
immutable
as $$
  select case
    when p_role = 'yonetici' then 'full'
    when p_role = 'ogretmen' then case p_feature
      when 'ogretmenler' then 'none'
      when 'ayarlar' then 'none'
      when 'yeniDonem' then 'none'
      else 'own'
    end
    when p_role = 'rehber' then case p_feature
      when 'denemeYukle' then 'none'
      when 'gorusmeNotlari' then 'full'
      when 'ogretmenler' then 'view'
      when 'ayarlar' then 'none'
      when 'yeniDonem' then 'none'
      else 'view'
    end
    else 'none'
  end;
$$;

-- lib/permissions.ts getAccess() eşdeğeri: super_admin/yonetici -> full,
-- permission_overrides varsa o, yoksa role_default_access().
create or replace function get_access(p_feature text)
returns text
language sql
security definer
set search_path = public
stable
as $$
  select case
    when is_super_admin() then 'full'
    else coalesce(
      (select po.access_level from permission_overrides po
        where po.profile_id = auth.uid() and po.feature_key = p_feature),
      role_default_access(current_role_name(), p_feature)
    )
  end;
$$;

-- Bir öğretmenin "kendi" sınıfları: teacher_classes ataması + ders_programi
-- slotlarında kendisine tanımlı sınıflar (lib/permissions.ts getScopedClassIds ile aynı).
create or replace function scoped_class_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select class_id from teacher_classes where profile_id = auth.uid()
  union
  select class_id from ders_programi where teacher_id = auth.uid() and deleted_at is null;
$$;

create or replace function scoped_student_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select id from students where class_id in (select scoped_class_ids());
$$;

-- ============================================================
-- schools / profiles / permission_overrides / teacher_classes
-- (profiles/schools temel politikaları 0002/0003'te; burada eksik olanlar tamamlanıyor)
-- ============================================================

create policy profiles_all_own_school_yonetici on profiles
  for all using (
    school_id = current_school() and current_role_name() = 'yonetici'
  );

create policy permission_overrides_select_own on permission_overrides
  for select using (profile_id = auth.uid());

create policy permission_overrides_all_yonetici on permission_overrides
  for all using (
    is_super_admin() or exists (
      select 1 from profiles p where p.id = permission_overrides.profile_id
        and p.school_id = current_school() and current_role_name() = 'yonetici'
    )
  );

create policy teacher_classes_select_own on teacher_classes
  for select using (profile_id = auth.uid());

create policy teacher_classes_all_yonetici on teacher_classes
  for all using (
    is_super_admin() or exists (
      select 1 from profiles p where p.id = teacher_classes.profile_id
        and p.school_id = current_school() and current_role_name() = 'yonetici'
    )
  );

-- ============================================================
-- plans (katalog, herkese açık okuma)
-- ============================================================
create policy plans_select_all on plans for select using (true);

-- ============================================================
-- Genel şema: her tenant tablosu için aynı desen.
--   select: get_access(feature) in ('own','view','full') [+ own ise scope filtresi]
--   insert/update/delete: get_access(feature) in ('own','full') [+ own ise scope filtresi]
-- ============================================================

-- classes / students / academic_years / settings / import_templates: 'siniflar' & 'ayarlar'
create policy classes_select on classes for select using (
  school_id = current_school() and get_access('siniflar') in ('own','view','full')
);
create policy classes_modify on classes for all using (
  school_id = current_school() and get_access('siniflar') in ('own','full')
);

create policy students_select on students for select using (
  school_id = current_school() and (
    get_access('siniflar') in ('view','full')
    or (get_access('siniflar') = 'own' and class_id in (select scoped_class_ids()))
  )
);
create policy students_modify on students for all using (
  school_id = current_school() and (
    get_access('siniflar') = 'full'
    or (get_access('siniflar') = 'own' and class_id in (select scoped_class_ids()))
  )
);

create policy academic_years_select on academic_years for select using (
  school_id = current_school()
);
create policy academic_years_modify on academic_years for all using (
  school_id = current_school() and get_access('yeniDonem') in ('own','full')
);

create policy settings_select on settings for select using (school_id = current_school());
create policy settings_modify on settings for all using (
  school_id = current_school() and get_access('ayarlar') in ('own','full')
);

create policy import_templates_all on import_templates for all using (
  school_id = current_school() and get_access('ayarlar') in ('own','full')
);

-- exams / exam_classes / exam_results: 'denemeler' (+ 'denemeYukle' for insert of new exams)
create policy exams_select on exams for select using (
  school_id = current_school() and get_access('denemeler') in ('own','view','full')
);
create policy exams_modify on exams for all using (
  school_id = current_school() and get_access('denemeYukle') in ('own','full')
);

create policy exam_classes_select on exam_classes for select using (
  exists (select 1 from exams e where e.id = exam_classes.exam_id and e.school_id = current_school())
);
create policy exam_classes_modify on exam_classes for all using (
  exists (
    select 1 from exams e where e.id = exam_classes.exam_id and e.school_id = current_school()
      and get_access('denemeYukle') in ('own','full')
  )
);

create policy exam_results_select on exam_results for select using (
  exists (
    select 1 from exams e where e.id = exam_results.exam_id and e.school_id = current_school()
      and (
        get_access('denemeler') in ('view','full')
        or (get_access('denemeler') = 'own' and exam_results.student_id in (select scoped_student_ids()))
      )
  )
);
create policy exam_results_modify on exam_results for all using (
  exists (select 1 from exams e where e.id = exam_results.exam_id and e.school_id = current_school())
  and get_access('denemeYukle') in ('own','full')
);

-- lessons (ders kataloğu — yazılılar/ders programı ortak liste)
create policy lessons_select on lessons for select using (school_id = current_school());
create policy lessons_modify on lessons for all using (
  school_id = current_school() and get_access('yazililar') in ('own','full')
);

-- written_exams: 'yazililar'
create policy written_exams_select on written_exams for select using (
  school_id = current_school() and (
    get_access('yazililar') in ('view','full')
    or (get_access('yazililar') = 'own' and student_id in (select scoped_student_ids()))
  )
);
create policy written_exams_modify on written_exams for all using (
  school_id = current_school() and (
    get_access('yazililar') = 'full'
    or (get_access('yazililar') = 'own' and student_id in (select scoped_student_ids()))
  )
);

-- homeworks / homework_students / homework_progress: 'odevler'
create policy homeworks_select on homeworks for select using (
  school_id = current_school() and (
    get_access('odevler') in ('view','full')
    or (get_access('odevler') = 'own' and (
      class_id in (select scoped_class_ids())
      or exists (select 1 from homework_students hs where hs.homework_id = homeworks.id and hs.student_id in (select scoped_student_ids()))
    ))
  )
);
create policy homeworks_modify on homeworks for all using (
  school_id = current_school() and (
    get_access('odevler') = 'full'
    or (get_access('odevler') = 'own' and (
      class_id in (select scoped_class_ids())
      or exists (select 1 from homework_students hs where hs.homework_id = homeworks.id and hs.student_id in (select scoped_student_ids()))
    ))
  )
);

create policy homework_students_select on homework_students for select using (
  exists (select 1 from homeworks h where h.id = homework_students.homework_id and h.school_id = current_school())
);
create policy homework_students_modify on homework_students for all using (
  exists (
    select 1 from homeworks h where h.id = homework_students.homework_id and h.school_id = current_school()
      and get_access('odevler') in ('own','full')
  )
);

create policy homework_progress_select on homework_progress for select using (
  exists (select 1 from homeworks h where h.id = homework_progress.homework_id and h.school_id = current_school())
);
create policy homework_progress_modify on homework_progress for all using (
  exists (
    select 1 from homeworks h where h.id = homework_progress.homework_id and h.school_id = current_school()
      and get_access('odevler') in ('own','full')
  )
);

-- etuts / etut_classes / etut_students: 'etutler'
create policy etuts_select on etuts for select using (
  school_id = current_school() and (
    get_access('etutler') in ('view','full')
    or (get_access('etutler') = 'own' and teacher_id = auth.uid())
  )
);
create policy etuts_modify on etuts for all using (
  school_id = current_school() and (
    get_access('etutler') = 'full'
    or (get_access('etutler') = 'own' and teacher_id = auth.uid())
  )
);

create policy etut_classes_select on etut_classes for select using (
  exists (select 1 from etuts e where e.id = etut_classes.etut_id and e.school_id = current_school())
);
create policy etut_classes_modify on etut_classes for all using (
  exists (select 1 from etuts e where e.id = etut_classes.etut_id and e.school_id = current_school())
);

create policy etut_students_select on etut_students for select using (
  exists (select 1 from etuts e where e.id = etut_students.etut_id and e.school_id = current_school())
);
create policy etut_students_modify on etut_students for all using (
  exists (select 1 from etuts e where e.id = etut_students.etut_id and e.school_id = current_school())
);

-- gorusme_notlari: 'gorusmeNotlari'
create policy gorusme_notlari_select on gorusme_notlari for select using (
  school_id = current_school() and (
    get_access('gorusmeNotlari') in ('view','full')
    or (get_access('gorusmeNotlari') = 'own' and student_id in (select scoped_student_ids()))
  )
);
create policy gorusme_notlari_modify on gorusme_notlari for all using (
  school_id = current_school() and (
    get_access('gorusmeNotlari') = 'full'
    or (get_access('gorusmeNotlari') = 'own' and student_id in (select scoped_student_ids()))
  )
);

-- lesson_hours / ders_programi / ders_oturumlari / devamsizlik: 'dersProgrami'
create policy lesson_hours_select on lesson_hours for select using (school_id = current_school());
create policy lesson_hours_modify on lesson_hours for all using (
  school_id = current_school() and get_access('dersProgrami') in ('own','full')
);

create policy ders_programi_select on ders_programi for select using (
  school_id = current_school() and (
    get_access('dersProgrami') in ('view','full')
    or (get_access('dersProgrami') = 'own' and (teacher_id = auth.uid() or class_id in (select scoped_class_ids())))
  )
);
create policy ders_programi_modify on ders_programi for all using (
  school_id = current_school() and (
    get_access('dersProgrami') = 'full'
    or (get_access('dersProgrami') = 'own' and (teacher_id = auth.uid() or class_id in (select scoped_class_ids())))
  )
);

create policy ders_oturumlari_select on ders_oturumlari for select using (
  school_id = current_school() and (
    get_access('dersProgrami') in ('view','full')
    or (get_access('dersProgrami') = 'own' and (teacher_id = auth.uid() or class_id in (select scoped_class_ids())))
  )
);
create policy ders_oturumlari_modify on ders_oturumlari for all using (
  school_id = current_school() and (
    get_access('dersProgrami') = 'full'
    or (get_access('dersProgrami') = 'own' and (teacher_id = auth.uid() or class_id in (select scoped_class_ids())))
  )
);

create policy devamsizlik_select on devamsizlik for select using (
  school_id = current_school() and (
    get_access('dersProgrami') in ('view','full')
    or (get_access('dersProgrami') = 'own' and (teacher_id = auth.uid() or class_id in (select scoped_class_ids())))
  )
);
create policy devamsizlik_modify on devamsizlik for all using (
  school_id = current_school() and (
    get_access('dersProgrami') = 'full'
    or (get_access('dersProgrami') = 'own' and (teacher_id = auth.uid() or class_id in (select scoped_class_ids())))
  )
);

-- karne_records / karne_topics: 'denemeler' kapsamında (karne = deneme raporu)
create policy karne_records_select on karne_records for select using (
  school_id = current_school() and (
    get_access('denemeler') in ('view','full')
    or (get_access('denemeler') = 'own' and student_id in (select scoped_student_ids()))
  )
);
create policy karne_records_modify on karne_records for all using (
  school_id = current_school() and get_access('denemeYukle') in ('own','full')
);

create policy karne_topics_select on karne_topics for select using (
  exists (select 1 from karne_records kr where kr.id = karne_topics.karne_record_id and kr.school_id = current_school())
);
create policy karne_topics_modify on karne_topics for all using (
  exists (
    select 1 from karne_records kr where kr.id = karne_topics.karne_record_id and kr.school_id = current_school()
      and get_access('denemeYukle') in ('own','full')
  )
);

-- contact_messages: tenant'sız, herkese açık pazarlama formu — anon insert
-- edebilir (form gönderimi), sadece super_admin okuyabilir.
create policy contact_messages_insert_anon on contact_messages for insert with check (true);
create policy contact_messages_select_super_admin on contact_messages for select using (is_super_admin());
