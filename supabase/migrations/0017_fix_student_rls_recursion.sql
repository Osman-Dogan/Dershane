-- 0016'da eklenen öğrenci-taraflı politikalar aynı döngüsel referans hatasına
-- düştü (0006'da personel tarafında zaten bir kez düzeltilmişti):
--   - homeworks_select_own_student -> homework_progress'e bakıyor
--   - homework_progress_select (0004) -> homeworks'e bakıyor
--   PostgREST bu iki tabloyu birlikte sorguladığında (veya planlayıcı ikisini
--   aynı anda değerlendirdiğinde) "infinite recursion detected in policy for
--   relation homeworks" hatası veriyor. Aynı döngü etuts <-> etut_students /
--   etut_classes arasında da var (etuts_select_own_student iki tabloya da
--   bakıyor, onlar da etuts'a bakıyor).
-- Çözüm: 0006'daki homework_student_scope_match() ile aynı desen — SECURITY
-- DEFINER fonksiyonu döngüyü kırar (fonksiyon sahibi RLS'i bypass eder).

create or replace function student_homework_progress_match(p_homework_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from homework_progress hp
    join students s on s.id = hp.student_id
    where hp.homework_id = p_homework_id
      and s.auth_user_id = auth.uid()
  );
$$;

drop policy if exists homeworks_select_own_student on homeworks;
create policy homeworks_select_own_student on homeworks for select using (
  student_homework_progress_match(homeworks.id)
);

create or replace function student_etut_match(p_etut_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from students s
    where s.auth_user_id = auth.uid()
      and (
        exists (select 1 from etut_students es where es.etut_id = p_etut_id and es.student_id = s.id)
        or exists (select 1 from etut_classes ec where ec.etut_id = p_etut_id and ec.class_id = s.class_id)
      )
  );
$$;

drop policy if exists etuts_select_own_student on etuts;
create policy etuts_select_own_student on etuts for select using (
  student_etut_match(etuts.id)
);
