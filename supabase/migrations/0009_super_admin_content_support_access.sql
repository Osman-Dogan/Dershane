-- Kapsamlı test turunda bulundu: super_admin destek amaçlı tüm okulların
-- verisini görebilmeli (kullanıcı onayı, bkz. Aşama 2 tasarım kararları),
-- ancak 0004_content_rls.sql'deki içerik tablosu politikalarının tamamı
-- "school_id = current_school()" şartını zorunlu kılıyor — super_admin'in
-- profiles.school_id'si null olduğu için current_school() de null dönüyor
-- ve bu şart hiçbir zaman sağlanmıyor. Sonuç: super_admin hiçbir okulun
-- students/classes/exams/... verisini göremiyordu (canlı testte doğrulandı).
--
-- Çözüm: mevcut politikaları değiştirmek yerine (permissive politikalar
-- aynı komut için OR'lanır), her içerik tablosuna sadece SELECT için ek bir
-- "is_super_admin()" politikası ekleniyor — yazma yetkisi kasıtlı olarak
-- tenant kullanıcılarında kalıyor (destek = görüntüleme, sessizce başka
-- okulun verisini değiştirme değil).

create policy classes_select_super_admin on classes for select using (is_super_admin());
create policy students_select_super_admin on students for select using (is_super_admin());
create policy academic_years_select_super_admin on academic_years for select using (is_super_admin());
create policy settings_select_super_admin on settings for select using (is_super_admin());
create policy import_templates_select_super_admin on import_templates for select using (is_super_admin());
create policy exams_select_super_admin on exams for select using (is_super_admin());
create policy exam_classes_select_super_admin on exam_classes for select using (is_super_admin());
create policy exam_results_select_super_admin on exam_results for select using (is_super_admin());
create policy lessons_select_super_admin on lessons for select using (is_super_admin());
create policy written_exams_select_super_admin on written_exams for select using (is_super_admin());
create policy homeworks_select_super_admin on homeworks for select using (is_super_admin());
create policy homework_students_select_super_admin on homework_students for select using (is_super_admin());
create policy homework_progress_select_super_admin on homework_progress for select using (is_super_admin());
create policy etuts_select_super_admin on etuts for select using (is_super_admin());
create policy etut_classes_select_super_admin on etut_classes for select using (is_super_admin());
create policy etut_students_select_super_admin on etut_students for select using (is_super_admin());
create policy gorusme_notlari_select_super_admin on gorusme_notlari for select using (is_super_admin());
create policy lesson_hours_select_super_admin on lesson_hours for select using (is_super_admin());
create policy ders_programi_select_super_admin on ders_programi for select using (is_super_admin());
create policy ders_oturumlari_select_super_admin on ders_oturumlari for select using (is_super_admin());
create policy devamsizlik_select_super_admin on devamsizlik for select using (is_super_admin());
create policy karne_records_select_super_admin on karne_records for select using (is_super_admin());
create policy karne_topics_select_super_admin on karne_topics for select using (is_super_admin());
create policy teacher_classes_select_super_admin on teacher_classes for select using (is_super_admin());
create policy permission_overrides_select_super_admin on permission_overrides for select using (is_super_admin());
