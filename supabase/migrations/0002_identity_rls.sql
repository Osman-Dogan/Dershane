-- Aşama 2 (Supabase Auth) için gereken minimum RLS politikaları.
-- Diğer tüm tablolar Aşama 4'te kapsamlı olarak ele alınacak.

-- profiles: kullanıcı sadece kendi satırını okuyabilir.
create policy profiles_select_own on profiles
  for select using (id = auth.uid());

-- super_admin: destek amaçlı tüm profilleri okuyabilir (onaylandı).
create policy profiles_select_super_admin on profiles
  for select using (
    exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'super_admin')
  );

-- schools: super_admin tüm okulları okur/yönetir.
create policy schools_all_super_admin on schools
  for all using (
    exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'super_admin')
  );

-- schools: yönetici kendi okulunu okuyabilir.
create policy schools_select_own on schools
  for select using (
    id = (select school_id from profiles where id = auth.uid())
  );
