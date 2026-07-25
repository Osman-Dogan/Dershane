-- homeworks_select/homeworks_modify politikaları homework_students'a exists ile
-- bakıyordu; homework_students_select politikası da homeworks'e exists ile
-- bakıyor — PostgREST'in homeworks+homework_students'ı tek sorguda embed etmesi
-- "infinite recursion detected in policy for relation homework_students" hatasına
-- yol açtı. 0003'teki is_super_admin() ile aynı çözüm: SECURITY DEFINER
-- fonksiyonu döngüyü kırar (fonksiyon sahibi RLS'i bypass eder).

create or replace function homework_student_scope_match(p_homework_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from homework_students hs
    where hs.homework_id = p_homework_id
      and hs.student_id in (select scoped_student_ids())
  );
$$;

drop policy if exists homeworks_select on homeworks;
create policy homeworks_select on homeworks for select using (
  school_id = current_school() and (
    get_access('odevler') in ('view','full')
    or (get_access('odevler') = 'own' and (
      class_id in (select scoped_class_ids())
      or homework_student_scope_match(homeworks.id)
    ))
  )
);

drop policy if exists homeworks_modify on homeworks;
create policy homeworks_modify on homeworks for all using (
  school_id = current_school() and (
    get_access('odevler') = 'full'
    or (get_access('odevler') = 'own' and (
      class_id in (select scoped_class_ids())
      or homework_student_scope_match(homeworks.id)
    ))
  )
);
