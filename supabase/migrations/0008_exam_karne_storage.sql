-- Aşama 3c artığı: deneme PDF'i ve öğrenci karne PDF'leri artık tarayıcı
-- IndexedDB'si yerine Supabase Storage'da tutuluyor.
--
-- Yol düzeni (RLS'in current_school()/scoped_student_ids() ile path'ten
-- okul/öğrenci kontrolü yapabilmesi için klasör bazlı, dosya adı sabit):
--   exam-pdfs/{school_id}/{exam_id}/exam.pdf
--   karne-pdfs/{school_id}/{exam_id}/{student_id}/karne.pdf

insert into storage.buckets (id, name, public)
values ('exam-pdfs', 'exam-pdfs', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('karne-pdfs', 'karne-pdfs', false)
on conflict (id) do nothing;

create policy exam_pdfs_select on storage.objects for select using (
  bucket_id = 'exam-pdfs'
  and (storage.foldername(name))[1] = current_school()::text
  and get_access('denemeler') in ('own', 'view', 'full')
);
create policy exam_pdfs_insert on storage.objects for insert with check (
  bucket_id = 'exam-pdfs'
  and (storage.foldername(name))[1] = current_school()::text
  and get_access('denemeYukle') in ('own', 'full')
);
create policy exam_pdfs_update on storage.objects for update using (
  bucket_id = 'exam-pdfs'
  and (storage.foldername(name))[1] = current_school()::text
  and get_access('denemeYukle') in ('own', 'full')
);
create policy exam_pdfs_delete on storage.objects for delete using (
  bucket_id = 'exam-pdfs'
  and (storage.foldername(name))[1] = current_school()::text
  and get_access('denemeYukle') in ('own', 'full')
);

create policy karne_pdfs_select on storage.objects for select using (
  bucket_id = 'karne-pdfs'
  and (storage.foldername(name))[1] = current_school()::text
  and (
    get_access('denemeler') in ('view', 'full')
    or (get_access('denemeler') = 'own' and (storage.foldername(name))[3]::uuid in (select scoped_student_ids()))
  )
);
create policy karne_pdfs_insert on storage.objects for insert with check (
  bucket_id = 'karne-pdfs'
  and (storage.foldername(name))[1] = current_school()::text
  and get_access('denemeYukle') in ('own', 'full')
);
create policy karne_pdfs_update on storage.objects for update using (
  bucket_id = 'karne-pdfs'
  and (storage.foldername(name))[1] = current_school()::text
  and get_access('denemeYukle') in ('own', 'full')
);
create policy karne_pdfs_delete on storage.objects for delete using (
  bucket_id = 'karne-pdfs'
  and (storage.foldername(name))[1] = current_school()::text
  and get_access('denemeYukle') in ('own', 'full')
);
