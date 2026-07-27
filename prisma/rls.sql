-- ============================================================================
-- TurfTaktic — Row Level Security
-- ============================================================================
-- Defence in depth for multi-tenancy. The application already filters every
-- query by courseId/orgId; these policies make the database enforce the same
-- boundary, so a bug in app code cannot leak one client's data to another.
--
-- HOW TO APPLY
--   Supabase dashboard → SQL Editor → paste and run. Re-runnable (idempotent).
--   Run it AFTER `prisma migrate deploy` / `prisma db push`, and again after
--   any migration that adds tables.
--
-- WHO IS AFFECTED
--   * The Prisma connection authenticates as the `postgres` owner role, which
--     has BYPASSRLS — so the server keeps full access and the app keeps
--     working today.
--   * The `anon` and `authenticated` roles (i.e. anything holding the
--     publishable key, including the browser) are governed by these policies.
--     With RLS enabled and no matching policy, access is denied by default.
--
-- STATUS: written now, meaningful once Supabase Auth is wired up and
--   Employee.authUserId is populated. Until then no browser client is issued
--   a session, so the effective posture is "deny all" — which is what we want.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Helpers: which courses / orgs does the calling user belong to?
-- SECURITY DEFINER so the lookup itself isn't blocked by RLS on Employee.
-- ---------------------------------------------------------------------------

create or replace function public.current_employee_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select e."id" from "Employee" e where e."authUserId" = auth.uid()::text limit 1
$$;

create or replace function public.user_course_ids()
returns setof text
language sql
stable
security definer
set search_path = public
as $$
  select cm."courseId"
  from "CourseMembership" cm
  join "Employee" e on e."id" = cm."employeeId"
  where e."authUserId" = auth.uid()::text
$$;

create or replace function public.user_org_ids()
returns setof text
language sql
stable
security definer
set search_path = public
as $$
  select distinct e."orgId" from "Employee" e where e."authUserId" = auth.uid()::text
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere. Deny-by-default until a policy matches.
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'Organization','Course','CourseMembership','Employee','Level','Skill',
    'EmployeeSkill','Task','TaskRequiredSkill','Tag','TaskTag','CourseArea',
    'StaffingRequirement','Availability','Shift','Assignment','ShiftTrade',
    'CourseMap','CourseSection','Hole','ParameterDef','MapLayer',
    'MapImageOverlay','FeatureType','MapFeature','MetricCategory',
    'MetricField','DataRecord','SavedChart'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- Drop existing policies first so this script can be re-run safely.
do $$
declare r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public' and policyname like 'tt_%'
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Course-scoped tables: readable/writable when the row's course is one of the
-- caller's courses.
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'CourseArea','Task','StaffingRequirement','Availability','Shift',
    'Assignment','ShiftTrade','CourseMap','DataRecord','SavedChart'
  ]
  loop
    execute format($f$
      create policy tt_%s_tenant on public.%I
        for all to authenticated
        using ("courseId" in (select public.user_course_ids()))
        with check ("courseId" in (select public.user_course_ids()))
    $f$, lower(t), t);
  end loop;
end $$;

-- The course itself, and membership rows.
create policy tt_course_tenant on public."Course"
  for all to authenticated
  using ("id" in (select public.user_course_ids()))
  with check ("id" in (select public.user_course_ids()));

create policy tt_coursemembership_tenant on public."CourseMembership"
  for all to authenticated
  using ("courseId" in (select public.user_course_ids()))
  with check ("courseId" in (select public.user_course_ids()));

-- ---------------------------------------------------------------------------
-- Org-scoped tables: people and shared taxonomies.
-- ---------------------------------------------------------------------------

create policy tt_organization_tenant on public."Organization"
  for all to authenticated
  using ("id" in (select public.user_org_ids()))
  with check ("id" in (select public.user_org_ids()));

do $$
declare t text;
begin
  foreach t in array array['Employee','Level','Skill','Tag','FeatureType','ParameterDef']
  loop
    execute format($f$
      create policy tt_%s_tenant on public.%I
        for all to authenticated
        using ("orgId" in (select public.user_org_ids()))
        with check ("orgId" in (select public.user_org_ids()))
    $f$, lower(t), t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Join / child tables: inherit their parent's tenancy.
-- ---------------------------------------------------------------------------

create policy tt_employeeskill_tenant on public."EmployeeSkill"
  for all to authenticated
  using (exists (
    select 1 from public."Employee" e
    where e."id" = "EmployeeSkill"."employeeId"
      and e."orgId" in (select public.user_org_ids())))
  with check (exists (
    select 1 from public."Employee" e
    where e."id" = "EmployeeSkill"."employeeId"
      and e."orgId" in (select public.user_org_ids())));

create policy tt_taskrequiredskill_tenant on public."TaskRequiredSkill"
  for all to authenticated
  using (exists (
    select 1 from public."Task" t
    where t."id" = "TaskRequiredSkill"."taskId"
      and t."courseId" in (select public.user_course_ids())))
  with check (exists (
    select 1 from public."Task" t
    where t."id" = "TaskRequiredSkill"."taskId"
      and t."courseId" in (select public.user_course_ids())));

create policy tt_tasktag_tenant on public."TaskTag"
  for all to authenticated
  using (exists (
    select 1 from public."Task" t
    where t."id" = "TaskTag"."taskId"
      and t."courseId" in (select public.user_course_ids())))
  with check (exists (
    select 1 from public."Task" t
    where t."id" = "TaskTag"."taskId"
      and t."courseId" in (select public.user_course_ids())));

-- Map children hang off CourseMap.courseId.
do $$
declare t text;
begin
  foreach t in array array['CourseSection','Hole','MapLayer','MapImageOverlay','MapFeature']
  loop
    execute format($f$
      create policy tt_%s_tenant on public.%I
        for all to authenticated
        using (exists (
          select 1 from public."CourseMap" m
          where m."id" = %I."mapId"
            and m."courseId" in (select public.user_course_ids())))
        with check (exists (
          select 1 from public."CourseMap" m
          where m."id" = %I."mapId"
            and m."courseId" in (select public.user_course_ids())))
    $f$, lower(t), t, t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Global agronomy taxonomy: readable by any signed-in user, writable only by
-- the server (which bypasses RLS). These rows are seeded from code.
-- ---------------------------------------------------------------------------

create policy tt_metriccategory_read on public."MetricCategory"
  for select to authenticated using (true);

create policy tt_metricfield_read on public."MetricField"
  for select to authenticated using (true);
