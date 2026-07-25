-- 0002'deki super_admin politikaları profiles tablosunu kendi içinde sorguladığı
-- için Postgres'te "infinite recursion detected in policy" hatası veriyordu.
-- Standart çözüm: RLS'i bypass eden bir SECURITY DEFINER fonksiyon üzerinden kontrol.

create or replace function is_super_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role = 'super_admin'
  );
$$;

drop policy if exists profiles_select_super_admin on profiles;
create policy profiles_select_super_admin on profiles
  for select using (is_super_admin());

drop policy if exists schools_all_super_admin on schools;
create policy schools_all_super_admin on schools
  for all using (is_super_admin());
