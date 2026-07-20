-- Students need to see peer enrollments for live seat counts on the week grid
drop policy if exists enrollments_select on public.enrollments;
create policy enrollments_select on public.enrollments for select to authenticated
  using (
    exists (
      select 1 from public.scheduling_weeks w
      where w.id = week_id and w.school_id = private.current_school_id()
    )
  );
