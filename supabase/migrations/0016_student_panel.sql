-- Öğrenci Paneli: öğrenciler artık kendi hesaplarıyla giriş yapabilir.
-- Öğrenciler BİLEREK `profiles` tablosuna eklenmiyor — mevcut current_role_name()/
-- current_school()/role_default_access() hepsi profiles'a bağlı, öğrencileri de
-- oraya eklemek bu fonksiyonların ve profiles.role check constraint'inin
-- değişmesini gerektirirdi. Bunun yerine students.auth_user_id ile ayrı,
-- eklemeli (additive) bir RLS katmanı kuruluyor — aşağıdaki hiçbir politika
-- mevcut personel politikalarını değiştirmiyor, sadece yenilerini ekliyor
-- (Postgres'te select politikaları OR'lanır).

alter table students add column if not exists auth_user_id uuid unique references auth.users(id);

-- ============================================================
-- Öğrencinin kendi verisini okuyabilmesi için eklemeli SELECT politikaları
-- ============================================================

create policy students_select_own_student on students for select using (
  auth_user_id = auth.uid()
);

-- Sidebar'da kurum adı/logosu göstermek için (StudentSidebar).
create policy settings_select_own_student on settings for select using (
  school_id = (select school_id from students where auth_user_id = auth.uid())
);

create policy classes_select_own_student on classes for select using (
  school_id = (select school_id from students where auth_user_id = auth.uid())
);

create policy exams_select_own_student on exams for select using (
  school_id = (select school_id from students where auth_user_id = auth.uid())
);

create policy exam_classes_select_own_student on exam_classes for select using (
  exists (
    select 1 from exams e
    where e.id = exam_classes.exam_id
      and e.school_id = (select school_id from students where auth_user_id = auth.uid())
  )
);

-- Sınıf arkadaşlarının ham puanlarına asla geniş erişim açılmıyor — sadece
-- öğrencinin KENDİ satırı okunabilir. Sınıf içi sıralama için aşağıdaki
-- student_exam_ranks() SECURITY DEFINER fonksiyonu kullanılır (ham satırları
-- değil, sadece {sıra, katılımcı sayısı, sınıf ortalaması} döner).
create policy exam_results_select_own_student on exam_results for select using (
  student_id = (select id from students where auth_user_id = auth.uid())
);

create policy written_exams_select_own_student on written_exams for select using (
  student_id = (select id from students where auth_user_id = auth.uid())
);

-- homework_progress kaydı olan her ödev o öğrenciye atanmış demektir (bkz.
-- lib/homeworks.ts getHomeworksForStudent — aynı mantık).
create policy homeworks_select_own_student on homeworks for select using (
  id in (
    select homework_id from homework_progress
    where student_id = (select id from students where auth_user_id = auth.uid())
  )
);

-- Öğrenci ödev durumunu sadece görüntüler, değiştiremez — "tamamlandı"
-- işaretlemesi öğretmen/rehber panelinden yapılır.
create policy homework_progress_select_own_student on homework_progress for select using (
  student_id = (select id from students where auth_user_id = auth.uid())
);

create policy etuts_select_own_student on etuts for select using (
  id in (
    select etut_id from etut_students where student_id = (select id from students where auth_user_id = auth.uid())
    union
    select etut_id from etut_classes where class_id = (select class_id from students where auth_user_id = auth.uid())
  )
);
create policy etut_students_select_own_student on etut_students for select using (
  student_id = (select id from students where auth_user_id = auth.uid())
);
create policy etut_classes_select_own_student on etut_classes for select using (
  class_id = (select class_id from students where auth_user_id = auth.uid())
);

create policy gorusme_notlari_select_own_student on gorusme_notlari for select using (
  student_id = (select id from students where auth_user_id = auth.uid())
);

create policy lesson_hours_select_own_student on lesson_hours for select using (
  school_id = (select school_id from students where auth_user_id = auth.uid())
);
create policy ders_programi_select_own_student on ders_programi for select using (
  class_id = (select class_id from students where auth_user_id = auth.uid())
);
create policy ders_oturumlari_select_own_student on ders_oturumlari for select using (
  class_id = (select class_id from students where auth_user_id = auth.uid())
);

create policy calisma_programi_select_own_student on ogrenci_calisma_programi for select using (
  student_id = (select id from students where auth_user_id = auth.uid())
);

create policy karne_records_select_own_student on karne_records for select using (
  student_id = (select id from students where auth_user_id = auth.uid())
);
create policy karne_topics_select_own_student on karne_topics for select using (
  karne_record_id in (
    select id from karne_records where student_id = (select id from students where auth_user_id = auth.uid())
  )
);

-- ============================================================
-- Deneme sıralaması: ham satırlara erişim açmadan, sadece {sıra, katılımcı
-- sayısı, sınıf ortalaması} döner. Sıralama öğrencinin KENDİ sınıfıyla
-- (exam_classes üzerinden aynı sınavı paylaşan sınıf arkadaşları) sınırlıdır.
-- ============================================================

create or replace function student_exam_ranks()
returns table(exam_id uuid, rank int, participant_count int, class_avg numeric)
language sql
security definer
set search_path = public
stable
as $$
  with me as (
    select id, class_id from students where auth_user_id = auth.uid()
  ),
  totals as (
    select er.exam_id, er.student_id, (er.turkce + er.matematik + er.sosyal + er.fen) as total
    from exam_results er
    join exam_classes ec on ec.exam_id = er.exam_id
    join me on ec.class_id = me.class_id
  ),
  ranked as (
    select
      t.exam_id,
      t.student_id,
      t.total,
      rank() over (partition by t.exam_id order by t.total desc) as rnk,
      count(*) over (partition by t.exam_id) as participant_count,
      avg(t.total) over (partition by t.exam_id) as class_avg
    from totals t
  )
  select r.exam_id, r.rnk::int, r.participant_count::int, round(r.class_avg, 2)
  from ranked r, me
  where r.student_id = me.id;
$$;
