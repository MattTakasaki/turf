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
- **Prisma** ORM + **SQLite** (no separate database server; Prisma downloads its own query engine per‑platform — nothing to compile)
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
echo 'DATABASE_URL="file:./dev.db"' > .env
npm install
npm run db:reset   # creates the SQLite DB and seeds sample crew, map, and metrics
npm run dev
```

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
| `npm run db:push` | Sync the schema to the SQLite DB |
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

## Data & persistence

All data lives in a single **SQLite** file at `prisma/dev.db` (portable across machines). The schema is defined in `prisma/schema.prisma`. Field‑data values and map geometry are stored as JSON strings (SQLite has no native JSON/enum types); the allowed values live as TypeScript unions/taxonomies in `lib/`.

---

## Notes

- **Tiles / weather:** the map uses free, no‑key tile providers (Esri satellite, OpenStreetMap, OpenTopoMap). A weather API and derived‑metric calculators (ET, dew point, frost risk) are planned to plug into the field‑data engine.
- **Roadmap:** weather integration + recommendation engine on the map, derived metrics, and an admin area for editing taxonomies.
