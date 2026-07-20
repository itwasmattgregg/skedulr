-- Skedulr initial schema: schools, blocks, profiles, offerings, weeks, enrollments, rules, RPCs, RLS

create extension if not exists pgcrypto;

create schema if not exists private;

create type public.user_role as enum ('admin', 'teacher', 'student');
create type public.offering_type as enum ('class', 'study_hour');
create type public.week_status as enum ('draft', 'open', 'closed');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  school_code text not null unique,
  timezone text not null default 'America/Chicago',
  active_days integer[] not null default '{1,2,3,4,5}',
  created_at timestamptz not null default now(),
  constraint schools_active_days_valid check (
    cardinality(active_days) > 0
    and active_days <@ array[1,2,3,4,5,6,7]
  )
);

create table public.time_blocks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  sort_order integer not null,
  label text not null,
  start_time time not null,
  end_time time not null,
  unique (school_id, sort_order),
  constraint time_blocks_range check (end_time > start_time)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  role public.user_role not null,
  display_name text not null,
  created_at timestamptz not null default now()
);

create index profiles_school_id_idx on public.profiles(school_id);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  login_code text not null,
  pin_hash text not null,
  grade text,
  created_at timestamptz not null default now(),
  unique (school_id, login_code)
);

create index students_school_login_idx on public.students(school_id, login_code);

create table public.offerings (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  type public.offering_type not null default 'class',
  capacity integer not null check (capacity > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index offerings_school_id_idx on public.offerings(school_id);

create table public.offering_meetings (
  id uuid primary key default gen_random_uuid(),
  offering_id uuid not null references public.offerings(id) on delete cascade,
  day_of_week integer not null check (day_of_week between 1 and 7),
  time_block_id uuid not null references public.time_blocks(id) on delete cascade,
  unique (offering_id, day_of_week, time_block_id)
);

create index offering_meetings_slot_idx
  on public.offering_meetings(day_of_week, time_block_id);

create table public.scheduling_weeks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  week_start date not null,
  status public.week_status not null default 'draft',
  created_at timestamptz not null default now(),
  unique (school_id, week_start)
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.scheduling_weeks(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  day_of_week integer not null check (day_of_week between 1 and 7),
  time_block_id uuid not null references public.time_blocks(id) on delete restrict,
  offering_id uuid not null references public.offerings(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (week_id, student_id, day_of_week, time_block_id)
);

create index enrollments_week_offering_idx on public.enrollments(week_id, offering_id);
create index enrollments_week_slot_idx
  on public.enrollments(week_id, day_of_week, time_block_id);

create table public.scheduling_rules (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  rule jsonb not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers (private)
-- ---------------------------------------------------------------------------

create or replace function private.current_profile()
returns public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from public.profiles where id = auth.uid();
$$;

create or replace function private.current_school_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select school_id from public.profiles where id = auth.uid();
$$;

create or replace function private.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'teacher')
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function private.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.id
  from public.students s
  where s.profile_id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Seat counts helper
-- ---------------------------------------------------------------------------

create or replace function public.offering_seat_count(p_week_id uuid, p_offering_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.enrollments
  where week_id = p_week_id and offering_id = p_offering_id;
$$;

grant execute on function public.offering_seat_count(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Claim / release seat (atomic)
-- ---------------------------------------------------------------------------

create or replace function public.claim_seat(
  p_week_id uuid,
  p_day_of_week integer,
  p_time_block_id uuid,
  p_offering_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student_id uuid := private.current_student_id();
  v_school_id uuid;
  v_week public.scheduling_weeks%rowtype;
  v_offering public.offerings%rowtype;
  v_meeting_ok boolean;
  v_seats integer;
  v_prev_offering uuid;
  v_rule jsonb;
  v_study_count integer;
  v_max integer;
  v_scope text;
  v_enrollment public.enrollments%rowtype;
begin
  if v_student_id is null then
    raise exception 'Not a student';
  end if;

  select * into v_week from public.scheduling_weeks where id = p_week_id for share;
  if not found then
    raise exception 'Week not found';
  end if;
  if v_week.status <> 'open' then
    raise exception 'Scheduling is not open for this week';
  end if;

  select school_id into v_school_id from public.students where id = v_student_id;
  if v_school_id <> v_week.school_id then
    raise exception 'School mismatch';
  end if;

  select * into v_offering from public.offerings where id = p_offering_id for update;
  if not found or not v_offering.active or v_offering.school_id <> v_school_id then
    raise exception 'Offering not available';
  end if;

  select exists (
    select 1 from public.offering_meetings om
    where om.offering_id = p_offering_id
      and om.day_of_week = p_day_of_week
      and om.time_block_id = p_time_block_id
  ) into v_meeting_ok;

  if not v_meeting_ok then
    raise exception 'Offering does not meet in this block';
  end if;

  select offering_id into v_prev_offering
  from public.enrollments
  where week_id = p_week_id
    and student_id = v_student_id
    and day_of_week = p_day_of_week
    and time_block_id = p_time_block_id;

  -- Capacity: count seats excluding this student's current enrollment in this offering
  select count(*)::integer into v_seats
  from public.enrollments e
  where e.week_id = p_week_id
    and e.offering_id = p_offering_id
    and not (
      e.student_id = v_student_id
      and e.day_of_week = p_day_of_week
      and e.time_block_id = p_time_block_id
    );

  if v_seats >= v_offering.capacity then
    raise exception 'Class is full';
  end if;

  -- Study hour max rules (day / week)
  if v_offering.type = 'study_hour' then
    for v_rule in
      select r.rule from public.scheduling_rules r
      where r.school_id = v_school_id and r.active = true
        and r.rule->>'type' = 'max_study_hours'
    loop
      v_max := (v_rule->>'max')::integer;
      v_scope := v_rule->>'scope';

      if v_scope = 'day' then
        select count(*)::integer into v_study_count
        from public.enrollments e
        join public.offerings o on o.id = e.offering_id
        where e.week_id = p_week_id
          and e.student_id = v_student_id
          and e.day_of_week = p_day_of_week
          and o.type = 'study_hour'
          and not (e.day_of_week = p_day_of_week and e.time_block_id = p_time_block_id);
        if v_study_count + 1 > v_max then
          raise exception 'Too many study hours for this day (max %)', v_max;
        end if;
      elsif v_scope = 'week' then
        select count(*)::integer into v_study_count
        from public.enrollments e
        join public.offerings o on o.id = e.offering_id
        where e.week_id = p_week_id
          and e.student_id = v_student_id
          and o.type = 'study_hour'
          and not (e.day_of_week = p_day_of_week and e.time_block_id = p_time_block_id);
        if v_study_count + 1 > v_max then
          raise exception 'Too many study hours for this week (max %)', v_max;
        end if;
      end if;
    end loop;
  end if;

  insert into public.enrollments (
    week_id, student_id, day_of_week, time_block_id, offering_id, updated_at
  ) values (
    p_week_id, v_student_id, p_day_of_week, p_time_block_id, p_offering_id, now()
  )
  on conflict (week_id, student_id, day_of_week, time_block_id)
  do update set
    offering_id = excluded.offering_id,
    updated_at = now()
  returning * into v_enrollment;

  select count(*)::integer into v_seats
  from public.enrollments
  where week_id = p_week_id and offering_id = p_offering_id;

  return jsonb_build_object(
    'enrollment', row_to_json(v_enrollment),
    'seats_taken', v_seats,
    'capacity', v_offering.capacity,
    'previous_offering_id', v_prev_offering
  );
end;
$$;

create or replace function public.release_seat(
  p_week_id uuid,
  p_day_of_week integer,
  p_time_block_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student_id uuid := private.current_student_id();
  v_week public.scheduling_weeks%rowtype;
  v_offering_id uuid;
begin
  if v_student_id is null then
    raise exception 'Not a student';
  end if;

  select * into v_week from public.scheduling_weeks where id = p_week_id;
  if not found or v_week.status <> 'open' then
    raise exception 'Scheduling is not open for this week';
  end if;

  delete from public.enrollments
  where week_id = p_week_id
    and student_id = v_student_id
    and day_of_week = p_day_of_week
    and time_block_id = p_time_block_id
  returning offering_id into v_offering_id;

  return jsonb_build_object('released_offering_id', v_offering_id);
end;
$$;

grant execute on function public.claim_seat(uuid, integer, uuid, uuid) to authenticated;
grant execute on function public.release_seat(uuid, integer, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.schools enable row level security;
alter table public.time_blocks enable row level security;
alter table public.profiles enable row level security;
alter table public.students enable row level security;
alter table public.offerings enable row level security;
alter table public.offering_meetings enable row level security;
alter table public.scheduling_weeks enable row level security;
alter table public.enrollments enable row level security;
alter table public.scheduling_rules enable row level security;

-- schools
create policy schools_select on public.schools for select to authenticated
  using (id = private.current_school_id());

create policy schools_admin_update on public.schools for update to authenticated
  using (private.is_admin() and id = private.current_school_id());

-- time_blocks
create policy time_blocks_select on public.time_blocks for select to authenticated
  using (school_id = private.current_school_id());

create policy time_blocks_admin_all on public.time_blocks for all to authenticated
  using (private.is_admin() and school_id = private.current_school_id())
  with check (private.is_admin() and school_id = private.current_school_id());

-- profiles
create policy profiles_select_school on public.profiles for select to authenticated
  using (school_id = private.current_school_id());

create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_admin_insert on public.profiles for insert to authenticated
  with check (private.is_admin() and school_id = private.current_school_id());

create policy profiles_admin_update on public.profiles for update to authenticated
  using (private.is_admin() and school_id = private.current_school_id());

-- students
create policy students_select on public.students for select to authenticated
  using (
    school_id = private.current_school_id()
    and (
      private.is_staff()
      or profile_id = auth.uid()
    )
  );

create policy students_admin_all on public.students for all to authenticated
  using (private.is_admin() and school_id = private.current_school_id())
  with check (private.is_admin() and school_id = private.current_school_id());

-- offerings
create policy offerings_select on public.offerings for select to authenticated
  using (school_id = private.current_school_id());

create policy offerings_teacher_insert on public.offerings for insert to authenticated
  with check (
    school_id = private.current_school_id()
    and (
      (private.current_role() = 'teacher' and teacher_id = auth.uid())
      or private.is_admin()
    )
  );

create policy offerings_teacher_update on public.offerings for update to authenticated
  using (
    school_id = private.current_school_id()
    and (teacher_id = auth.uid() or private.is_admin())
  )
  with check (
    school_id = private.current_school_id()
    and (teacher_id = auth.uid() or private.is_admin())
  );

create policy offerings_teacher_delete on public.offerings for delete to authenticated
  using (
    school_id = private.current_school_id()
    and (teacher_id = auth.uid() or private.is_admin())
  );

-- offering_meetings
create policy meetings_select on public.offering_meetings for select to authenticated
  using (
    exists (
      select 1 from public.offerings o
      where o.id = offering_id and o.school_id = private.current_school_id()
    )
  );

create policy meetings_staff_all on public.offering_meetings for all to authenticated
  using (
    private.is_staff()
    and exists (
      select 1 from public.offerings o
      where o.id = offering_id
        and o.school_id = private.current_school_id()
        and (o.teacher_id = auth.uid() or private.is_admin())
    )
  )
  with check (
    private.is_staff()
    and exists (
      select 1 from public.offerings o
      where o.id = offering_id
        and o.school_id = private.current_school_id()
        and (o.teacher_id = auth.uid() or private.is_admin())
    )
  );

-- scheduling_weeks
create policy weeks_select on public.scheduling_weeks for select to authenticated
  using (school_id = private.current_school_id());

create policy weeks_admin_all on public.scheduling_weeks for all to authenticated
  using (private.is_admin() and school_id = private.current_school_id())
  with check (private.is_admin() and school_id = private.current_school_id());

-- Direct insert/update/delete blocked for clients; use claim_seat / release_seat
-- (security definer RPCs bypass RLS)

-- enrollments: all school members can read (seat counts); writes via RPC only
create policy enrollments_select on public.enrollments for select to authenticated
  using (
    exists (
      select 1 from public.scheduling_weeks w
      where w.id = week_id and w.school_id = private.current_school_id()
    )
  );

-- scheduling_rules
create policy rules_select on public.scheduling_rules for select to authenticated
  using (school_id = private.current_school_id());

create policy rules_admin_all on public.scheduling_rules for all to authenticated
  using (private.is_admin() and school_id = private.current_school_id())
  with check (private.is_admin() and school_id = private.current_school_id());

-- Realtime
alter publication supabase_realtime add table public.enrollments;
