-- Capacity is per meeting slot (day + time block), not across the whole offering.
-- Multi-meeting classes (e.g. Maker Lab MWF) each get their own seat pool.

create index if not exists enrollments_week_offering_slot_idx
  on public.enrollments(week_id, offering_id, day_of_week, time_block_id);

-- Slot-aware seat count helper (keeps old name's offering-wide helper replaced)
create or replace function public.offering_seat_count(
  p_week_id uuid,
  p_offering_id uuid,
  p_day_of_week integer,
  p_time_block_id uuid
)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.enrollments
  where week_id = p_week_id
    and offering_id = p_offering_id
    and day_of_week = p_day_of_week
    and time_block_id = p_time_block_id;
$$;

-- Drop the old 2-arg offering-wide helper if present
drop function if exists public.offering_seat_count(uuid, uuid);

grant execute on function public.offering_seat_count(uuid, uuid, integer, uuid) to authenticated;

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
  v_prev_enrollment_id uuid;
  v_rule jsonb;
  v_study_count integer;
  v_max integer;
  v_scope text;
  v_enrollment public.enrollments%rowtype;
begin
  if v_student_id is null then
    raise exception 'Not a student' using errcode = 'P0001';
  end if;

  -- Serialize claims against the same offering (capacity checked per slot below)
  select * into v_offering
  from public.offerings
  where id = p_offering_id
  for update;

  if not found or not v_offering.active then
    raise exception 'Offering not available' using errcode = 'P0001';
  end if;

  select * into v_week
  from public.scheduling_weeks
  where id = p_week_id
  for share;

  if not found then
    raise exception 'Week not found' using errcode = 'P0001';
  end if;
  if v_week.status <> 'open' then
    raise exception 'Scheduling is not open for this week' using errcode = 'P0001';
  end if;

  select school_id into v_school_id from public.students where id = v_student_id;
  if v_school_id is distinct from v_week.school_id
     or v_offering.school_id is distinct from v_school_id then
    raise exception 'School mismatch' using errcode = 'P0001';
  end if;

  select exists (
    select 1 from public.offering_meetings om
    where om.offering_id = p_offering_id
      and om.day_of_week = p_day_of_week
      and om.time_block_id = p_time_block_id
  ) into v_meeting_ok;

  if not v_meeting_ok then
    raise exception 'Offering does not meet in this block' using errcode = 'P0001';
  end if;

  select e.id, e.offering_id
  into v_prev_enrollment_id, v_prev_offering
  from public.enrollments e
  where e.week_id = p_week_id
    and e.student_id = v_student_id
    and e.day_of_week = p_day_of_week
    and e.time_block_id = p_time_block_id
  for update;

  -- Same pick is a no-op success
  if v_prev_offering is not null and v_prev_offering = p_offering_id then
    select count(*)::integer into v_seats
    from public.enrollments
    where week_id = p_week_id
      and offering_id = p_offering_id
      and day_of_week = p_day_of_week
      and time_block_id = p_time_block_id;

    return jsonb_build_object(
      'enrollment', (
        select row_to_json(e) from public.enrollments e where e.id = v_prev_enrollment_id
      ),
      'seats_taken', v_seats,
      'capacity', v_offering.capacity,
      'previous_offering_id', v_prev_offering,
      'unchanged', true
    );
  end if;

  -- Capacity for this meeting slot only, excluding this student's current seat here
  select count(*)::integer into v_seats
  from public.enrollments e
  where e.week_id = p_week_id
    and e.offering_id = p_offering_id
    and e.day_of_week = p_day_of_week
    and e.time_block_id = p_time_block_id
    and e.student_id is distinct from v_student_id;

  if v_seats >= v_offering.capacity then
    raise exception 'Class is full' using errcode = 'P0001';
  end if;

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
          raise exception 'Too many study hours for this day (max %)', v_max
            using errcode = 'P0001';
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
          raise exception 'Too many study hours for this week (max %)', v_max
            using errcode = 'P0001';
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
  where week_id = p_week_id
    and offering_id = p_offering_id
    and day_of_week = p_day_of_week
    and time_block_id = p_time_block_id;

  return jsonb_build_object(
    'enrollment', row_to_json(v_enrollment),
    'seats_taken', v_seats,
    'capacity', v_offering.capacity,
    'previous_offering_id', v_prev_offering,
    'unchanged', false
  );
end;
$$;
