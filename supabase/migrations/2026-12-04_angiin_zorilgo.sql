-- 🤝 Ангийн хамтын зорилго. Supabase → SQL Editor дээр нэг удаа ажиллуулна. Дахин ажиллуулахад аюулгүй.
-- Багш долоо хоногийн зорилго тавина; сурагчид зөвхөн ангийн НИЙТ дүнг харна (хэн хэдийг хийсэн нь харагдахгүй).

create table if not exists class_goals (
  id uuid primary key default gen_random_uuid(),
  grade int not null,
  section text,                 -- null = ангийн бүх бүлэг
  metric text not null check (metric in ('lesson', 'game', 'review', 'points')),
  target int not null check (target between 1 and 100000),
  reward text,
  week_start date not null,     -- тухайн долоо хоногийн Даваа гараг
  created_by uuid references profiles,
  created_at timestamptz not null default now()
);
create index if not exists class_goals_grade on class_goals (grade, week_start);
alter table class_goals enable row level security;
drop policy if exists "goals read" on class_goals;
drop policy if exists "goals write" on class_goals;
drop policy if exists "goals delete" on class_goals;
create policy "goals read" on class_goals for select using (auth.uid() is not null);
create policy "goals write" on class_goals for insert with check (is_teacher());
create policy "goals delete" on class_goals for delete using (is_teacher());
grant select, insert, delete on class_goals to authenticated;

-- Зорилгын ахиц: тухайн анги/бүлгийн сурагчдын тухайн долоо хоногийн (Улаанбаатарын цагаар) НИЙТ тоо.
-- Оролдлогын RLS-ийг тойрохын тулд security definer, гэхдээ зөвхөн нэг тоо буцаана.
-- Сурагч зөвхөн өөрийн ангийн зорилгын ахицыг авна.
create or replace function class_goal_progress(p_goal uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  g class_goals;
  me profiles;
  t0 timestamptz;
  t1 timestamptz;
  n int;
begin
  select * into g from class_goals where id = p_goal;
  if not found then return 0; end if;
  select * into me from profiles where id = auth.uid();
  if not found then raise exception 'Нэвтэрнэ үү'; end if;
  if me.role <> 'teacher' and (me.grade <> g.grade or (g.section is not null and me.section is distinct from g.section)) then
    raise exception 'Зөвхөн өөрийн ангийн зорилгыг харна';
  end if;
  t0 := g.week_start::timestamp at time zone 'Asia/Ulaanbaatar';
  t1 := (g.week_start + 7)::timestamp at time zone 'Asia/Ulaanbaatar';

  with a as (
    select at.user_id, at.kind, at.topic_id, at.points, at.created_at
    from attempts at join profiles p on p.id = at.user_id
    where p.role = 'student' and p.grade = g.grade and (g.section is null or p.section = g.section)
      and at.created_at >= t0 and at.created_at < t1
  )
  select case g.metric
    when 'lesson' then (select count(distinct (user_id, topic_id)) from a where kind = 'lesson')
    when 'game' then (select count(*) from a where kind in ('mcq', 'match', 'order'))
    when 'review' then (select count(distinct (user_id, (created_at at time zone 'Asia/Ulaanbaatar')::date)) from a where kind = 'review')
    when 'points' then (select coalesce(sum(points), 0) from a)
  end into n;
  return coalesce(n, 0);
end $$;

revoke all on function class_goal_progress(uuid) from public, anon;
grant execute on function class_goal_progress(uuid) to authenticated;
