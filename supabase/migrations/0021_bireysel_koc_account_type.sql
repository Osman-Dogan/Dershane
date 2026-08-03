-- Bireysel Koç Hesabı: bir okul kaydı artık iki türden biri olabilir —
-- normal çok-kullanıcılı bir dershane, ya da birebir ders veren tek kişilik
-- bir "bireysel koçluk" hesabı. Bu alan sadece hangi UI'ın gösterileceğini
-- belirler (bkz. lib/session.ts, components/layout/Sidebar.tsx,
-- app/(panel)/siniflar/page.tsx, components/panel/DersBaslangicPaneli.tsx) —
-- veri modeli/RLS/RBAC mantığı tamamen aynı kalır, sadece etiket ve
-- görünürlük değişir.
alter table schools
  add column account_type text not null default 'dershane'
  check (account_type in ('dershane', 'bireysel_kocluk'));

-- lib/session.ts artık öğrenci oturumunda da schools(account_type)'ı embed
-- ile okuyor (bkz. fetchProfileSession) — 0016'da personel için
-- schools_select_own zaten vardı ama öğrenci tarafı için hiç yoktu, bu da
-- join'in RLS'te sessizce boş dönmesine (ve accountType'ın hep "dershane"
-- varsayılmasına) yol açardı. 0016'daki diğer *_select_own_student
-- politikalarıyla aynı desen.
create policy schools_select_own_student on schools for select using (
  id = (select school_id from students where auth_user_id = auth.uid())
);
