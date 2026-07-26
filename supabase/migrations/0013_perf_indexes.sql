-- Performans: birleşik primary key'lerin ikinci kolonundan sorgulanan
-- tablolarda eksik indeksler (btree PK bu yönde verimli kullanılamıyor),
-- ve karne_topics.karne_record_id'de hiç indeks yoktu.
create index if not exists idx_homework_progress_student on homework_progress(student_id);
create index if not exists idx_homework_students_student on homework_students(student_id);
create index if not exists idx_etut_students_student on etut_students(student_id);
create index if not exists idx_etut_classes_class on etut_classes(class_id);
create index if not exists idx_karne_topics_record on karne_topics(karne_record_id);
