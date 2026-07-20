-- Allow anon to look up school by code (for login UX only — limited columns)
create policy schools_anon_select_code on public.schools
  for select to anon
  using (true);
