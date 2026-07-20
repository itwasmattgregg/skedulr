-- Demo seed for Skedulr (safe to re-run after wiping DEMO school)

create extension if not exists pgcrypto;

do $$
declare
  v_school_id uuid;
  v_admin_id uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
  v_teacher_id uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2';
  v_ava_id uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3';
  v_ben_id uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa4';
  v_cora_id uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa5';
  v_b1 uuid; v_b2 uuid; v_b3 uuid; v_b4 uuid; v_b5 uuid; v_b6 uuid;
  v_off uuid;
  v_class_ids uuid[] := '{}';
  v_week_start date;
  v_pin_hash text := crypt('1234', gen_salt('bf'));
begin
  -- wipe prior demo
  select id into v_school_id from public.schools where school_code = 'DEMO';
  if v_school_id is not null then
    delete from public.schools where id = v_school_id;
  end if;

  delete from auth.identities where user_id in (v_admin_id, v_teacher_id, v_ava_id, v_ben_id, v_cora_id);
  delete from auth.users where id in (v_admin_id, v_teacher_id, v_ava_id, v_ben_id, v_cora_id);

  insert into public.schools (id, name, school_code, timezone, active_days)
  values (gen_random_uuid(), 'Horizon Learning Studio', 'DEMO', 'America/Chicago', '{1,2,3,4,5}')
  returning id into v_school_id;

  -- auth users helper
  perform 1; -- noop for structure

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values
    ('00000000-0000-0000-0000-000000000000', v_admin_id, 'authenticated', 'authenticated',
     'admin@demo.skedulr.local', crypt('password123', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_teacher_id, 'authenticated', 'authenticated',
     'teacher@demo.skedulr.local', crypt('password123', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_ava_id, 'authenticated', 'authenticated',
     'ava1@demo.skedulr.local', crypt('1234', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_ben_id, 'authenticated', 'authenticated',
     'ben2@demo.skedulr.local', crypt('1234', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_cora_id, 'authenticated', 'authenticated',
     'cora3@demo.skedulr.local', crypt('1234', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

  insert into auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  )
  select id, id,
    format('{"sub":"%s","email":"%s"}', id::text, email)::jsonb,
    'email', id::text, now(), now(), now()
  from auth.users
  where id in (v_admin_id, v_teacher_id, v_ava_id, v_ben_id, v_cora_id);

  insert into public.profiles (id, school_id, role, display_name) values
    (v_admin_id, v_school_id, 'admin', 'Alex Admin'),
    (v_teacher_id, v_school_id, 'teacher', 'Taylor Teacher'),
    (v_ava_id, v_school_id, 'student', 'Ava Student'),
    (v_ben_id, v_school_id, 'student', 'Ben Student'),
    (v_cora_id, v_school_id, 'student', 'Cora Student');

  insert into public.students (profile_id, school_id, login_code, pin_hash, grade) values
    (v_ava_id, v_school_id, 'AVA1', v_pin_hash, '6'),
    (v_ben_id, v_school_id, 'BEN2', v_pin_hash, '6'),
    (v_cora_id, v_school_id, 'CORA3', v_pin_hash, '6');

  insert into public.time_blocks (school_id, sort_order, label, start_time, end_time) values
    (v_school_id, 1, 'Block 1', '09:00', '10:00') returning id into v_b1;
  insert into public.time_blocks (school_id, sort_order, label, start_time, end_time) values
    (v_school_id, 2, 'Block 2', '10:15', '11:15') returning id into v_b2;
  insert into public.time_blocks (school_id, sort_order, label, start_time, end_time) values
    (v_school_id, 3, 'Block 3', '11:30', '12:30') returning id into v_b3;
  insert into public.time_blocks (school_id, sort_order, label, start_time, end_time) values
    (v_school_id, 4, 'Block 4', '13:30', '14:30') returning id into v_b4;
  insert into public.time_blocks (school_id, sort_order, label, start_time, end_time) values
    (v_school_id, 5, 'Block 5', '14:45', '15:45') returning id into v_b5;
  insert into public.time_blocks (school_id, sort_order, label, start_time, end_time) values
    (v_school_id, 6, 'Block 6', '16:00', '17:00') returning id into v_b6;

  -- Maker Lab MWF B1
  insert into public.offerings (school_id, teacher_id, title, type, capacity)
  values (v_school_id, v_teacher_id, 'Maker Lab', 'class', 8) returning id into v_off;
  v_class_ids := array_append(v_class_ids, v_off);
  insert into public.offering_meetings (offering_id, day_of_week, time_block_id) values
    (v_off, 1, v_b1), (v_off, 3, v_b1), (v_off, 5, v_b1);

  -- Story Workshop M-F B2
  insert into public.offerings (school_id, teacher_id, title, type, capacity)
  values (v_school_id, v_teacher_id, 'Story Workshop', 'class', 10) returning id into v_off;
  v_class_ids := array_append(v_class_ids, v_off);
  insert into public.offering_meetings (offering_id, day_of_week, time_block_id) values
    (v_off, 1, v_b2), (v_off, 2, v_b2), (v_off, 3, v_b2), (v_off, 4, v_b2), (v_off, 5, v_b2);

  -- Outdoor Science Tu/Th B3
  insert into public.offerings (school_id, teacher_id, title, type, capacity)
  values (v_school_id, v_teacher_id, 'Outdoor Science', 'class', 12) returning id into v_off;
  v_class_ids := array_append(v_class_ids, v_off);
  insert into public.offering_meetings (offering_id, day_of_week, time_block_id) values
    (v_off, 2, v_b3), (v_off, 4, v_b3);

  -- Math Studio MWF B3
  insert into public.offerings (school_id, teacher_id, title, type, capacity)
  values (v_school_id, v_teacher_id, 'Math Studio', 'class', 10) returning id into v_off;
  insert into public.offering_meetings (offering_id, day_of_week, time_block_id) values
    (v_off, 1, v_b3), (v_off, 3, v_b3), (v_off, 5, v_b3);

  -- Art Atelier Mon B4 + Fri B5
  insert into public.offerings (school_id, teacher_id, title, type, capacity)
  values (v_school_id, v_teacher_id, 'Art Atelier', 'class', 8) returning id into v_off;
  insert into public.offering_meetings (offering_id, day_of_week, time_block_id) values
    (v_off, 1, v_b4), (v_off, 5, v_b5);

  -- Music Ensemble Tu/Th B4
  insert into public.offerings (school_id, teacher_id, title, type, capacity)
  values (v_school_id, v_teacher_id, 'Music Ensemble', 'class', 15) returning id into v_off;
  insert into public.offering_meetings (offering_id, day_of_week, time_block_id) values
    (v_off, 2, v_b4), (v_off, 4, v_b4);

  -- Quiet Study all slots
  insert into public.offerings (school_id, teacher_id, title, type, capacity)
  values (v_school_id, v_teacher_id, 'Quiet Study', 'study_hour', 20) returning id into v_off;
  insert into public.offering_meetings (offering_id, day_of_week, time_block_id)
  select v_off, d, b
  from unnest(array[1,2,3,4,5]) as d,
       unnest(array[v_b1,v_b2,v_b3,v_b4,v_b5,v_b6]) as b;

  -- Movement & Play
  insert into public.offerings (school_id, teacher_id, title, type, capacity)
  values (v_school_id, v_teacher_id, 'Movement & Play', 'class', 16) returning id into v_off;
  insert into public.offering_meetings (offering_id, day_of_week, time_block_id) values
    (v_off, 1, v_b5), (v_off, 2, v_b5), (v_off, 3, v_b5), (v_off, 4, v_b5), (v_off, 5, v_b4);

  -- Community Circle all days B6
  insert into public.offerings (school_id, teacher_id, title, type, capacity)
  values (v_school_id, v_teacher_id, 'Community Circle', 'class', 30) returning id into v_off;
  insert into public.offering_meetings (offering_id, day_of_week, time_block_id) values
    (v_off, 1, v_b6), (v_off, 2, v_b6), (v_off, 3, v_b6), (v_off, 4, v_b6), (v_off, 5, v_b6);

  insert into public.scheduling_rules (school_id, rule) values
    (v_school_id, '{"type":"max_study_hours","scope":"day","max":2}'),
    (v_school_id, '{"type":"max_study_hours","scope":"week","max":6}'),
    (v_school_id, jsonb_build_object(
      'type', 'min_from_set',
      'offering_ids', to_jsonb(v_class_ids[1:3]),
      'min', 1,
      'label', 'At least 1 core elective'
    ));

  v_week_start := date_trunc('week', current_date)::date + 1; -- Monday of current ISO week-ish
  -- Postgres date_trunc('week') is Monday in some locales; ensure Monday:
  v_week_start := current_date - ((extract(dow from current_date)::int + 6) % 7);

  insert into public.scheduling_weeks (school_id, week_start, status)
  values (v_school_id, v_week_start, 'open');
end $$;
