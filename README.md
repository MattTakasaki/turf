# GolfWMS

Workforce & agronomy management for golf‑course maintenance crews. Built turf‑crew‑first, with room to grow into proshop and golf‑ops.

It covers four areas today:

- **Scheduling & crew** — skills/levels, availability, an auto‑scheduler, a drag‑and‑drop daily task board, and shift trades with manager approval.
- **Course map** — a geo‑referenced Leaflet map (satellite / street / topographic tiles + image overlays) where you draw greens, tees, bunkers, plot sprinklers/drains, and tag features to holes and parameters.
- **Field data** — a modular engine tracking ~130 agronomic/operational inputs across 17 categories, by manual entry or CSV import.
- **Statistics** — preset and custom graphs over the field data, plus a filterable data explorer.

---

## Tech stack

- **Next.js 14** (App Router) + **React 18** + **TypeScript**
- **Tailwind CSS** (dark theme)
- **Prisma** ORM + **PostgreSQL** hosted on **Supabase** (Prisma downloads its own query engine per‑platform — nothing to compile)
- **Supabase** for Auth, Storage and Realtime (`@supabase/supabase-js`)
- **Leaflet** + **Geoman** (map drawing), **Recharts** (charts), **dnd‑kit** (drag‑and‑drop)

No native build tools required. Runs on macOS (incl. Apple Silicon), Windows, and Linux.

---

## Prerequisites

- **Node.js 20+** (`node -v` to check). Install via [nvm](https://github.com/nvm-sh/nvm) or `brew install node`.
- Internet access at runtime for the map's tile providers (the app still runs offline — tiles just won't load).

---

## Setup & run

> **Important:** never copy `node_modules` between machines/OSes. Always run a fresh `npm install`.

```bash
npm install        # installs deps + generates the Prisma client
npm run dev        # starts the dev server
```

Then open **http://localhost:3000**.

### If this is a fresh clone (or you want fresh sample data)

`.env`, the database file, and uploaded images are gitignored, so a fresh clone needs them created:

```bash
cp .env.example .env   # then fill in your Supabase values (see below)
npm install
npm run db:push        # create the tables in Supabase
npm run db:seed        # seed a demo organization + course
npm run db:rls         # apply Row Level Security policies
npm run dev
```

### Supabase configuration

Copy these from your Supabase project:

| Variable | Where to find it | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Settings → Database → Connection string | **Pooler**, transaction mode (port `6543`, `?pgbouncer=true`) |
| `DIRECT_URL` | same page | **Pooler**, session mode (port `5432`) — used for migrations |

> **Use the pooler for both.** The direct `db.<ref>.supabase.co` host is IPv6‑only and unreachable from networks without IPv6. On the pooler the username is `postgres.<project-ref>`, not plain `postgres`.
>
> **Password:** paste the value only (no surrounding brackets), and URL‑encode reserved characters — `[`→`%5B`, `]`→`%5D`, `@`→`%40`, `#`→`%23`. An unencoded character mis‑parses the URL and surfaces as a confusing “authentication failed for user `postgres`”.
| `SUPABASE_URL` | Settings → API | |
| `SUPABASE_ANON_KEY` | Settings → API | Publishable key (`sb_publishable_…`) — browser‑safe, constrained by RLS |
| `SUPABASE_SECRET_KEY` | Settings → API | **Bypasses RLS. Server only.** Never prefix with `NEXT_PUBLIC_`, never commit |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Settings → API | Required for **auth** (browser login + server session). Same values as above; must be `NEXT_PUBLIC_` to reach the browser |
| `SUPABASE_SEED_PASSWORD` | you choose | Password for every auto-created seed login |

### If you copied the whole folder (to keep existing data)

Delete `node_modules` and `.next` first (they're large and platform‑specific), then:

```bash
npm install
npm run dev
```

Your `prisma/dev.db`, `.env`, and `public/uploads/` come along with the folder copy.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server on :3000 |
| `npm run build` / `npm start` | Production build / serve |
| `npm run db:push` | Sync the schema to Postgres (no migration file) |
| `npm run db:migrate` | Create + apply a migration |
| `npm run db:deploy` | Apply pending migrations (CI/production) |
| `npm run db:rls` | Apply Row Level Security policies (`prisma/rls.sql`) |
| `npm run db:seed` | Seed sample data (crew, levels, tasks, map, metrics) |
| `npm run db:reset` | Reset the DB and reseed (**wipes data**) |
| `npm run db:studio` | Open Prisma Studio to browse/edit the DB |

---

## Using the app

There's no login yet — use the **"Viewing as"** selector in the top‑right to switch between a manager (e.g. Dale Morrow) and any crew member. Managers land on the management side; crew see their own schedule and shift trades.

Manager sections: **Overview · Daily Board · Course Map · Tasks · Data (Field Data + Statistics) · Staffing (Scheduling + Crew & Skills + Trade Approvals)**.

---

## Project layout

```
app/
  page.tsx            # role-based redirect (manager → /manage, crew → /me)
  me/ shifts/ trades/ # employee-facing pages
  manage/             # manager pages: board, map, tasks, data, statistics, schedule, employees, trades
  actions/            # server actions (mutations)
  api/map/upload/     # image-overlay upload route
components/           # UI + feature components (map/, data/, statistics/, …)
lib/                  # db client, domain logic, taxonomies, chart helpers
prisma/
  schema.prisma       # data model
  seed.ts             # main seed (calls seedMap + seedMetrics)
public/uploads/       # uploaded map images (gitignored)
```

---

## Authentication

Sign-in is **Supabase Auth (email + password)**. Middleware protects every route: unauthenticated requests redirect to `/login`.

Each `Employee` links to a Supabase Auth user via `authUserId`, and the app resolves the current user (and their org/course) from the session. `npm run db:seed` **auto-creates a confirmed login for every seeded employee**, all sharing `SUPABASE_SEED_PASSWORD`, so you can sign in immediately:

- Manager: `dale@golfwms.test`
- Crew: `jake@golfwms.test` (and the other seeded emails)

Row Level Security (`prisma/rls.sql`) becomes live now that sessions exist: policies resolve the caller's courses through `CourseMembership → Employee.authUserId → auth.uid()`.

**Dev-only impersonation:** outside production, a signed-in manager gets a "View as" selector to see the app as any employee in their org — handy for testing crew vs. manager views. It's off in production builds and never grants access beyond the manager's own org.

## Data & persistence

Data lives in **PostgreSQL on Supabase**. The schema is defined in `prisma/schema.prisma`.

The model is **multi‑tenant**: an `Organization` owns many `Course`s.

- **Org‑scoped** — `Employee`, `Level`, `Skill`, `Tag`, `FeatureType`, `ParameterDef`. Shared vocabulary across every course in the org.
- **Course‑scoped** — all operational, spatial and observational data. Every row carries an indexed `courseId`.
- **Global** — the agronomy metric taxonomy (`MetricCategory`/`MetricField`), seeded from `lib/metrics.ts`.

`Employee` belongs to the organization; `CourseMembership` links staff to the courses they work at, so one person can cover several courses.

Open‑ended values (map geometry as GeoJSON, feature properties, field‑data values, chart configs) are **JSONB**, so new tracked inputs need no migration. Stable value sets are real Postgres **enums**.

**Tenant isolation is enforced twice:** the app filters every query by `courseId`/`orgId` (`lib/tenant.ts`), and Row Level Security (`prisma/rls.sql`) enforces the same boundary inside Postgres.

---

## Notes

- **Tiles / weather:** the map uses free, no‑key tile providers (Esri satellite, OpenStreetMap, OpenTopoMap). A weather API and derived‑metric calculators (ET, dew point, frost risk) are planned to plug into the field‑data engine.
- **Roadmap:** weather integration + recommendation engine on the map, derived metrics, and an admin area for editing taxonomies.
