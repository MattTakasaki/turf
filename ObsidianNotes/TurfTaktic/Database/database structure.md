The database is PostgreSQL, hosted on Supabase (see [[database hosting]]). Prisma owns the schema and migrations; the live definition lives in `prisma/schema.prisma`.

The structure is built around one idea: **the organization is the tenant, and the course is the unit of work.** This is what makes the platform refactorable for other golf courses rather than a one-off, which was the requirement in [[database]].

## The three scoping tiers

Every table sits in exactly one tier. Knowing which tier a table is in tells you how to query it safely.

**Organization-scoped** — the company and everything it shares across its courses:
`Organization`, `Employee`, `Level`, `Skill`, `Tag`, `FeatureType`, `ParameterDef`

Skills and levels are defined once per organization, so a Level 3 Specialist means the same thing at every course, and staff can move between courses without their qualifications being redefined.

**Course-scoped** — everything operational, spatial and observational:
`Course`, `CourseArea`, `Task`, `Shift`, `Availability`, `StaffingRequirement`, `Assignment`, `ShiftTrade`, `CourseMap` (+ `CourseSection`, `Hole`, `MapLayer`, `MapFeature`, `MapImageOverlay`), `DataRecord`, `SavedChart`

Every one of these rows carries an indexed `courseId`. That single column is what makes tenant isolation a one-predicate filter and keeps the RLS policies simple.

**Global** — `MetricCategory`, `MetricField`

The agronomy vocabulary (air temperature, soil pH, green speed...) is universal, so it is defined once in code and seeded for everyone. If a course ever needs its own custom metric, add a nullable `orgId` and filter on `orgId is null or orgId = :org`.

## People and courses

`Employee` belongs to the organization, not to a course. `CourseMembership` joins an employee to each course they work at, with a role. A superintendent covering three courses is one person with three membership rows, not three duplicate records. This is why the scheduler asks "who is a member of this course" rather than "who exists".

## Data storage choices

- **Real enums** for stable value sets (statuses, departments, sources). The database rejects a bad status instead of trusting the application.
- **JSONB** for the deliberately open-ended parts: map `geometry` (GeoJSON), feature `properties`, field-data `values`, chart `config`. This is what lets the metric taxonomy grow without a migration every time a new input is tracked, which was the scalability requirement.
- **Indexes on the hot paths**, not on everything: `(courseId, date)` for the scheduling views, `(courseId, categoryKey, recordedAt)` for field data and charts.

The JSONB choice is the answer to the tension in [[database]] between "rigid integrity" and "must accept new forms of data input". Structural things (who, where, when, which course) are real columns with real foreign keys; the measurements themselves are schemaless.

## Access and isolation

See [[database access]]. Two layers:

1. The application filters every query by `courseId`/`orgId` via `lib/tenant.ts`.
2. Row Level Security in `prisma/rls.sql` enforces the same rule inside Postgres, so an application bug cannot leak data across tenants. Policies resolve the caller's courses through `CourseMembership` → `Employee.authUserId` → `auth.uid()`.

RLS becomes fully meaningful once Supabase Auth is wired in and `Employee.authUserId` is populated. Until then no browser session exists, so the effective posture for the public key is deny-all, and the server connection (which bypasses RLS) does the work.

## Spatial data

Map geometry is GeoJSON in JSONB for now, which works directly with Prisma and needed no rewrite of the existing map code. The 3D/topographic direction in [[map display]] will eventually want PostGIS geometry columns with real spatial indexes for slope, distance and terrain analytics. That can be added alongside the JSONB — Supabase supports the PostGIS extension — rather than replacing it.

## Growing this

- **A second course**: create a `Course` row and add `CourseMembership` rows. Nothing else changes.
- **A second organization**: create an `Organization`, seed its taxonomies. Completely isolated by RLS.
- **A new tracked input**: add a `MetricField`. No migration.
- **A new kind of map object**: add a `FeatureType`. No migration.
