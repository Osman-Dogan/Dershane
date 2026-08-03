-- Çalışma programına isim ekler ve öğrenci+hafta başına tek kayıt sınırını
-- kaldırır — artık aynı öğrenci için birden çok isimli program saklanabilir
-- (ör. "Yaz Programı", "Deneme Öncesi Program"), kaydederken kullanıcı ya
-- yeni bir isimle yeni kayıt oluşturur ya da var olan bir kaydın üzerine yazar.

alter table ogrenci_calisma_programi
  add column if not exists name text not null default 'Çalışma Programı';

alter table ogrenci_calisma_programi
  drop constraint if exists ogrenci_calisma_programi_student_id_week_start_key;
