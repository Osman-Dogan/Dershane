-- Performans denetimi (RLS + sorgu kalıpları): bu 3 kolon RLS politikalarında
-- ve/veya sık sorgularda kullanılıyor ama hiç indeksi yoktu.
create index if not exists idx_homeworks_class on homeworks(class_id);
create index if not exists idx_ders_oturumlari_teacher on ders_oturumlari(teacher_id);
create index if not exists idx_devamsizlik_teacher on devamsizlik(teacher_id);
