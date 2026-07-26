-- Admin paneli (SaaS katmanı) daha önce localStorage üzerinden çalışıyordu
-- (lib/plans.ts, lib/subscribers.ts, lib/contact-messages.ts) — hiçbiri gerçek
-- Supabase'e bağlı değildi, bu yüzden admin panelinden "oluşturulan" hesaplarla
-- giriş yapılamıyordu. Bu migration, zaten var olan plans/schools/contact_messages
-- tablolarını gerçekten kullanılabilir hale getirir.

-- Varsayılan planlar (sadece tablo boşsa eklenir).
insert into plans (name, price, description, recommended, student_limit)
select v.name, v.price, v.description, v.recommended, v.student_limit
from (values
  ('Temel', 299::numeric, 'Temel modüller', false, 30),
  ('Pro', 699::numeric, 'Tüm modüller', true, 100),
  ('Kurumsal', 1299::numeric, 'Tüm modüller + API', false, null)
) as v(name, price, description, recommended, student_limit)
where not exists (select 1 from plans);

-- plans: herkes (anonim dahil) görüntüleyebilir (pazarlama sayfasındaki
-- fiyatlandırma bölümü için), sadece super_admin ekleyip/düzenleyip/silebilir.
create policy plans_select_public on plans for select using (true);
create policy plans_modify_super_admin on plans for all
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'super_admin'))
  with check (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'super_admin'));

-- contact_messages: herkes (anonim dahil) mesaj gönderebilir (site formu),
-- sadece super_admin okuyup silebilir.
create policy contact_messages_insert_public on contact_messages for insert with check (true);
create policy contact_messages_manage_super_admin on contact_messages for all
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'super_admin'))
  with check (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'super_admin'));
