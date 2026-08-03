-- Rehber öğretmen, kendisine atanan derslerde diğer öğretmenler gibi ders
-- başlatıp devamsızlık girebilmeli (bkz. components/panel/DersBaslangicPaneli.tsx,
-- şu ana kadar sadece role==='ogretmen' için çalışıyordu). Bunun için rehberin
-- dersProgrami erişimi "view"den "full"a çıkarılıyor — lib/permissions.ts
-- ROLE_DEFAULTS ile birebir aynı olmalı (bkz. 0010'daki orijinal tanım).
create or replace function role_default_access(p_role text, p_feature text)
returns text
language sql
immutable
as $$
  select case
    when p_role = 'yonetici' then 'full'
    when p_role = 'ogretmen' then case p_feature
      when 'ogretmenler' then 'none'
      when 'ayarlar' then 'none'
      when 'yeniDonem' then 'none'
      when 'denemeYukle' then 'none'
      else 'own'
    end
    when p_role = 'rehber' then case p_feature
      when 'denemeYukle' then 'full'
      when 'gorusmeNotlari' then 'full'
      when 'dersProgrami' then 'full'
      when 'ogretmenler' then 'view'
      when 'ayarlar' then 'none'
      when 'yeniDonem' then 'none'
      else 'view'
    end
    else 'none'
  end;
$$;
