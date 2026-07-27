-- 1) Öğretmenler artık ders programına ders ekleyip düzenleyemesin — sadece
--    tam yetkili (yönetici) kullanıcılar ders_programi'na yazabilir. Görüntüleme
--    (own/view/full) davranışı değişmiyor, sadece "own" seviyesindeki yazma
--    izni kaldırılıyor.
drop policy if exists ders_programi_modify on ders_programi;
create policy ders_programi_modify on ders_programi for all using (
  school_id = current_school() and get_access('dersProgrami') = 'full'
);

-- 2) profiles select politikaları şimdiye kadar sadece "kendi satırın" veya
--    "yönetici -> tüm okul" izniydi. Bu yüzden ders programı, öğretmenler
--    listesi gibi yerlerde öğretmen adı gösterilirken plain ogretmen/rehber
--    kullanıcılar diğer öğretmenlerin profil satırını hiç okuyamıyordu (RLS
--    sessizce satırı filtreliyordu) — ders programındaki hücrelerde sadece
--    ders adı görünüp öğretmen adının boş kalmasının kök nedeni buydu.
--    Aynı okuldaki herkesin birbirinin temel profil bilgisini (ad/branş/telefon/
--    rol) görebilmesi bir okul içi personel dizini için makul bir kapsam.
create policy profiles_select_same_school on profiles
  for select using (school_id = current_school());
