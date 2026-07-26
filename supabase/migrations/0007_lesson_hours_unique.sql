-- getLessonHours() ilk kullanımda okul için varsayılan 7 ders saatini
-- otomatik olarak kalıcı hale getiriyor; ancak bu tabloda (lessons'un
-- aksine) eşzamanlı ilk çağrılara karşı bir unique kısıt yoktu, bu da
-- Ders Programı sayfasında birden fazla event listener'ın (ROSTER_EVENT,
-- LESSON_HOURS_EVENT, TEACHERS_EVENT) aynı anda tetiklenmesiyle çift
-- kayıt oluşmasına yol açtı (canlı testte gözlemlendi).
--
-- Önce mevcut çift kayıtlar temizlenir — ders_programi.period_id'nin
-- referans aldığı satır korunur, diğeri silinir; sonra unique kısıt eklenir
-- ki client artık insert çakışmasını 23505 olarak yakalayıp tekrar okuyabilsin.

with keep as (
  select distinct on (lh.school_id, lh.sort_order)
    lh.id
  from lesson_hours lh
  order by
    lh.school_id,
    lh.sort_order,
    (exists (select 1 from ders_programi dp where dp.period_id = lh.id)) desc,
    lh.id
)
delete from lesson_hours
where id not in (select id from keep);

alter table lesson_hours add constraint uq_lesson_hours_school_sort unique (school_id, sort_order);
