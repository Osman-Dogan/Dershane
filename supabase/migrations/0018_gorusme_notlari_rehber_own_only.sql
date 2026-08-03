-- Rehber öğretmen rolü gorusmeNotlari için "full" erişime sahip (bkz.
-- ROLE_DEFAULTS, lib/permissions.ts) — ama bu, okuldaki TÜM görüşme
-- notlarını (başka rehberler/yöneticiler tarafından girilenler dahil)
-- görüp değiştirebildiği anlamına geliyordu. İstenen: rehber sadece KENDİ
-- girdiği notları görsün/düzenlesin; yönetici ise (aynı "full" seviyesi)
-- okuldaki tüm notları görmeye devam etmeli — bu yüzden salt erişim
-- seviyesine değil, current_role_name()'e göre ayrım yapılıyor.

drop policy if exists gorusme_notlari_select on gorusme_notlari;
create policy gorusme_notlari_select on gorusme_notlari for select using (
  school_id = current_school() and (
    (get_access('gorusmeNotlari') = 'full' and current_role_name() <> 'rehber')
    or (get_access('gorusmeNotlari') = 'full' and current_role_name() = 'rehber' and created_by = auth.uid())
    or (get_access('gorusmeNotlari') = 'view')
    or (get_access('gorusmeNotlari') = 'own' and student_id in (select scoped_student_ids()))
  )
);

drop policy if exists gorusme_notlari_modify on gorusme_notlari;
create policy gorusme_notlari_modify on gorusme_notlari for all using (
  school_id = current_school() and (
    (get_access('gorusmeNotlari') = 'full' and current_role_name() <> 'rehber')
    or (get_access('gorusmeNotlari') = 'full' and current_role_name() = 'rehber' and created_by = auth.uid())
    or (get_access('gorusmeNotlari') = 'own' and student_id in (select scoped_student_ids()))
  )
);

-- Öğrenci panelinden "Rehberlik Notları" bölümü kaldırıldı (bu notlar
-- öğrenciye gösterilmemesi gereken içerik) — öğrencinin kendi notlarını
-- okuyabildiği eklemeli politika artık gereksiz, kaldırılıyor.
drop policy if exists gorusme_notlari_select_own_student on gorusme_notlari;
