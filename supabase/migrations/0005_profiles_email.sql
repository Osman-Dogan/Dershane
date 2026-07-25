-- auth.users PostgREST üzerinden (publishable key ile) sorgulanamıyor, ama
-- Öğretmenler sayfası e-postayı listede/detayda göstermesi gerekiyor.
-- Denormalize edilmiş bir kopya: hesap oluşturulurken/güncellenirken
-- app/api/teachers route'ları tarafından senkron tutulur.
alter table profiles add column email text;
