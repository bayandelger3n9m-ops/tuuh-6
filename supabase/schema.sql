-- Бяцхан археологич (6-р ангийн түүх): Supabase мэдээллийн сангийн схем (Амжилтын схем дээр суурилсан).
-- Supabase → SQL Editor → энэ файлыг бүтнээр нь ажиллуулна. Дахин ажиллуулахад аюулгүй.
-- Сурагч, багш нар утасны дугаар + нууц үгээр бүртгүүлж нэвтэрнэ
-- (утасны дугаарыг <дугаар>@tuuh6.school гэсэн имэйл болгож хадгална).
-- Authentication → Providers → Email → "Confirm email"-ийг УНТРААНА.

-- 1. Тохиргоо: багшийн бүртгэлийн код
create table if not exists app_settings (
  key text primary key,
  value text not null
);
insert into app_settings (key, value) values ('teacher_code', 'ӨӨРЧЛӨӨРЭЙ-2026')
  on conflict (key) do nothing;
alter table app_settings enable row level security; -- хэн ч уншиж чадахгүй, зөвхөн функцууд

-- 2. Хэрэглэгчийн профайл
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null,
  role text not null check (role in ('student', 'teacher')),
  last_name text not null,
  first_name text not null,
  grade int not null,            -- сурагч: 6 (7 = 6-р ангиа дүүргэсэн); багш: заадаг анги
  section text,                  -- бүлэг: 1, 2, 3...
  theme jsonb,
  avatar_url text,               -- профайл зураг (Тохиргоо)
  login_count int not null default 0,
  last_seen timestamptz,
  created_at timestamptz not null default now()
);
alter table profiles enable row level security;

create or replace function is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'teacher');
$$;

drop policy if exists "own profile read" on profiles;
drop policy if exists "own profile update" on profiles;
create policy "own profile read" on profiles for select using (id = auth.uid() or is_teacher());
create policy "own profile update" on profiles for update using (id = auth.uid() or is_teacher());

-- Сурагч өөрийн анги, бүлэг, эрхээ өөрчилж чадахгүй — зөвхөн багш.
create or replace function guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then
    if new.grade is distinct from old.grade or new.section is distinct from old.section
       or new.role is distinct from old.role or new.username is distinct from old.username then
      raise exception 'Анги, бүлгийг зөвхөн багш өөрчилнө';
    end if;
  elsif new.role is distinct from old.role then
    raise exception 'Эрхийг өөрчлөх боломжгүй';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on profiles;
create trigger profiles_guard before update on profiles for each row execute function guard_profile();

-- Бүртгүүлэхэд профайл автоматаар үүснэ; багшийн кодыг шалгана.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := new.raw_user_meta_data;
  r text := coalesce(m->>'role', 'student');
begin
  if r = 'teacher' and (m->>'teacher_code') is distinct from (select value from app_settings where key = 'teacher_code') then
    raise exception 'teacher code invalid';
  end if;
  if (m->>'grade')::int not in (6) then
    raise exception 'grade invalid';
  end if;
  insert into profiles (id, username, role, last_name, first_name, grade, section, login_count, last_seen)
  values (new.id, m->>'username', r, m->>'last_name', m->>'first_name', (m->>'grade')::int,
          case when r = 'student' then lower(m->>'section') end, 1, now());
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Нэвтрэлтийн тоо (хандалт)
create or replace function touch_login() returns void
language sql security definer set search_path = public as $$
  update profiles set login_count = login_count + 1, last_seen = now() where id = auth.uid();
$$;

-- Шинэ хичээлийн жил: 6-р ангийн сурагчдыг "дүүргэсэн" (7) болгоно. Зөвхөн багш.
create or replace function promote_all_students() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'Зөвхөн багш'; end if;
  update profiles set grade = 7 where role = 'student' and grade = 6;
end $$;

-- 3. Оролдлого: хичээл уншсан (lesson), тоглоом тоглосон (mcq, match, order), давтлага (review), алдаа засах (fix)
create table if not exists attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  kind text not null,
  grade int not null,
  topic_id text,
  title text,
  score int not null,
  total int not null,
  points int not null default 0, -- энэ оролдлогоор авсан оноо (lib/score.js)
  streak int not null default 0, -- хамгийн урт дараалсан зөв хариулт
  duration_sec int,
  answers jsonb,
  assignment_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists attempts_user on attempts (user_id, created_at);
-- review = өдрийн давтлага, fix = алдааны дэвтэр (migrations/2026-12-02_davtlaga.sql)
alter table attempts drop constraint if exists attempts_kind_check;
alter table attempts add constraint attempts_kind_check
  check (kind in ('lesson', 'mcq', 'match', 'order', 'review', 'fix'));
create index if not exists attempts_user_kind on attempts (user_id, kind, created_at);
alter table attempts enable row level security;
drop policy if exists "attempt read" on attempts;
drop policy if exists "attempt insert" on attempts;
create policy "attempt read" on attempts for select using (user_id = auth.uid() or is_teacher());
create policy "attempt insert" on attempts for insert with check (user_id = auth.uid());

-- 4. Багшийн нэмсэн асуулт
create table if not exists custom_questions (
  id uuid primary key default gen_random_uuid(),
  grade int not null,
  topic_id text not null,
  q text not null,
  o jsonb not null,
  a int not null,
  e text,
  created_by uuid references profiles,
  created_at timestamptz not null default now()
);
alter table custom_questions enable row level security;
drop policy if exists "questions read" on custom_questions;
drop policy if exists "questions write" on custom_questions;
drop policy if exists "questions delete" on custom_questions;
create policy "questions read" on custom_questions for select using (auth.uid() is not null);
create policy "questions write" on custom_questions for insert with check (is_teacher());
create policy "questions delete" on custom_questions for delete using (is_teacher());

-- 5. Даалгавар
create table if not exists assignments (
  id uuid primary key default gen_random_uuid(),
  grade int not null,
  section text,                 -- null = ангийн бүх бүлэг
  topic_id text not null,
  kind text not null default 'mcq' check (kind in ('lesson', 'mcq', 'match', 'order')),
  title text not null,
  due_date date,
  created_by uuid references profiles,
  created_at timestamptz not null default now()
);
alter table assignments enable row level security;
drop policy if exists "assignments read" on assignments;
drop policy if exists "assignments write" on assignments;
drop policy if exists "assignments delete" on assignments;
create policy "assignments read" on assignments for select using (auth.uid() is not null);
create policy "assignments write" on assignments for insert with check (is_teacher());
create policy "assignments delete" on assignments for delete using (is_teacher());

-- 6. Хурдасгах индекс
create index if not exists profiles_role_grade on profiles (role, grade, section, last_name);
create index if not exists assignments_grade on assignments (grade, created_at);

-- 7. Багш сурагчийн нууц үгийг шинэчлэх (Амжилтын reset_password.sql)
create or replace function teacher_reset_password(p_user uuid, p_password text)
returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not is_teacher() then
    raise exception 'Зөвхөн багш нууц үг шинэчилнэ';
  end if;
  if not exists (select 1 from profiles where id = p_user and role = 'student') then
    raise exception 'Сурагч олдсонгүй';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Нууц үг хамгийн багадаа 6 тэмдэгт';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_user;
end $$;

revoke all on function teacher_reset_password(uuid, text) from public, anon;
grant execute on function teacher_reset_password(uuid, text) to authenticated;

-- 8. Нэвтэрсэн хэрэглэгчийн эрх (шинэ Supabase төсөл автоматаар өгдөггүй). migrations/2026-12-02b_erh.sql-тэй ижил.
grant usage on schema public to authenticated;

grant select, update on profiles to authenticated;                  -- профайл: өөрийнхөө, багш бүгдийг
grant select, insert on attempts to authenticated;                  -- оролдлого: өөрийнхөө, багш бүгдийг харна
grant select, insert, delete on custom_questions to authenticated;  -- нэмэх/устгах нь зөвхөн багш (RLS)
grant select, insert, delete on assignments to authenticated;       -- нэмэх/устгах нь зөвхөн багш (RLS)

grant execute on function is_teacher() to authenticated;            -- RLS дүрмүүд дотор ашиглагдана
grant execute on function touch_login() to authenticated;
grant execute on function promote_all_students() to authenticated;  -- дотроо багш мөн эсэхийг шалгана
grant execute on function teacher_reset_password(uuid, text) to authenticated;

-- Профайл зургийн сан (Тохиргоо → Миний мэдээлэл)

-- Зургийн сан: нийтэд уншигдана, хэрэглэгч бүр зөвхөн өөрийн хавтас (<user id>/...) руу бичнэ. 1MB хүртэл.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "avatars read" on storage.objects;
drop policy if exists "avatars upload" on storage.objects;
drop policy if exists "avatars update" on storage.objects;
drop policy if exists "avatars delete" on storage.objects;
create policy "avatars read" on storage.objects for select using (bucket_id = 'avatars');
create policy "avatars upload" on storage.objects for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars update" on storage.objects for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars delete" on storage.objects for delete
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Ангийн хамтын зорилго (migrations/2026-12-04_angiin_zorilgo.sql-тэй ижил)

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
