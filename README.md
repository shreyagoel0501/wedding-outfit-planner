# Wedding Season Outfit Planner

A single-user web app for planning what to wear to every event of every wedding in a season.
You keep a personal closet of items with photos, build a look for each event, and the app
warns you before you repeat an outfit in front of the same circle of guests. A stats page
shows your most worn pieces and the ones you have never worn.

## Who it is for

Someone attending several Indian weddings in one season — mehndi, sangeet, wedding ceremony,
reception — who does not want to be seen in the same outfit twice by the same crowd. Weddings
are grouped by a circle (for example "college friends"), so the app knows which crowds have
already seen each outfit.

## Tech stack

- Next.js 16.5.0 (App Router) with React 19.3.1 and TypeScript 5
- Tailwind CSS 4.3.3
- Prisma 7.10.1 with the PrismaPg adapter (`@prisma/adapter-pg`) and `pg`
- PostgreSQL 17 (the `postgres:17` Docker image)
- Node 24 (the `node:24-alpine` Docker image) and Docker Compose

## Architecture

The browser talks only to Next.js pages and route handlers. Pages are React client
components that call `/api/*` through a small fetch helper. Route handlers validate input
and serialize responses with helpers in `lib`, read and write data through the Prisma
client, and store uploaded photos as files in `UPLOADS_DIR`. Everything runs in two
containers under Docker Compose: the app on port 3000 and Postgres on host port 5433
(forwarded to 5432 inside the Compose network, where the app reaches it as `db:5432`).

```mermaid
flowchart TB
    browser["Browser"]

    subgraph compose["Docker Compose"]
        subgraph appc["app container - Next.js 16 - exposes host port 3000"]
            pages["Pages - React client components in app"]
            api["API route handlers in app/api"]
            lib["lib - validation, serialize, uploads, dates, circle"]
            client["Prisma client - PrismaPg adapter"]
            photos["Photo files in UPLOADS_DIR"]
        end

        subgraph dbc["db container - PostgreSQL 17 - host port 5433 forwards to 5432"]
            pg["Postgres database planner"]
        end

        vpgdata[("Named volume pgdata - database files")]
        vuploads[("Named volume uploads - photo files")]
    end

    browser -->|"HTTP port 3000"| pages
    pages -->|"JSON over fetch"| api
    api --> lib
    api --> client
    api --> photos
    client -->|"SQL to db port 5432"| pg
    pg --- vpgdata
    photos --- vuploads
```

## Data model

Four tables defined in `prisma/schema.prisma`. There is no cost field anywhere — the app
does not track prices.

```mermaid
erDiagram
    Wedding {
        string id PK "uuid"
        string coupleNames
        string city
        string circle
        date startDate "stored as a date"
        date endDate "stored as a date"
        string notes "nullable"
    }
    Event {
        string id PK "uuid"
        string weddingId FK "also indexed"
        string name
        date date "stored as a date"
        string startTime "nullable HH:MM 24h"
        string dressCode "nullable"
    }
    Item {
        string id PK "uuid"
        string name
        string category "OUTFIT, JEWELRY, SHOES, BAG, DUPATTA or OTHER"
        string color "nullable"
        string photoFileName "nullable uuid plus extension"
        string notes "nullable"
    }
    EventItem {
        string eventId PK, FK "composite key with itemId"
        string itemId PK, FK "composite key with eventId"
    }

    Wedding ||--o{ Event : "has many"
    Event ||--o{ EventItem : "look links"
    Item ||--o{ EventItem : "worn at"
```

- A Wedding has many Events; Event and Item are many-to-many through the EventItem join
  table, whose composite primary key `(eventId, itemId)` makes a duplicate link impossible.
- Deleting a wedding cascades to its events and their looks. Items survive.
- Deleting an item that is used at any event is blocked with a 409 that names where it is
  worn ("Worn at Priya and Arjun's Wedding Ceremony. Remove it from that look first.").
- Event dates must fall inside their wedding's start and end dates.

## Environment variables

Copy `.env.example` to `.env` (`cp .env.example .env`); `.env` is gitignored, the example
file is not. The values below are safe local defaults, not secrets.

| Name | What it is for | Example value |
|---|---|---|
| `DATABASE_URL` | Connection string used by Prisma on the host (points at the Compose database on port 5433) | `postgresql://planner:planner@localhost:5433/planner` |
| `POSTGRES_USER` | Database user created by the db container | `planner` |
| `POSTGRES_PASSWORD` | Database password for that user | `planner` |
| `POSTGRES_DB` | Database name | `planner` |
| `UPLOADS_DIR` | Folder where uploaded photos are written (defaults to `./uploads` on the host) | `./uploads` |

Inside Docker you do not need `DATABASE_URL` or `UPLOADS_DIR` from `.env`: docker-compose.yml
sets them itself (`DATABASE_URL` points at the `db` service on port 5432, `UPLOADS_DIR` is
`/app/uploads`). The `POSTGRES_*` variables configure the database container.

## Run it with Docker (the main way)

```bash
git clone <your-repo-url>
cd <your-repo-folder>
cp .env.example .env
docker compose up --build -d
```

Migrations run on their own: the app container's start command (the Dockerfile `CMD`) is
`npx prisma migrate deploy && npm start`, so every container start applies pending
migrations before the server starts.

Then load the sample data and open the app:

```bash
docker compose exec app npx prisma db seed
```

Open http://localhost:3000. The seed adds two weddings that share the "college friends"
circle, six events, and eleven items — the six outfits have photos, the five accessories
have none — including one outfit worn at both weddings, which makes the repeat warning
easy to try.

## Run it for development (optional)

```bash
npm install
docker compose up -d db
npm run db:migrate   # prisma migrate deploy
npm run db:seed      # prisma db seed
npm run dev
```

The dev server runs on http://localhost:3000 and uses the Compose database through host
port 5433. Uploaded photos land in `./uploads` on the host.

## Persistence

Data and photos live in two named Docker volumes: `pgdata` (database files) and `uploads`
(photo files). `docker compose down` followed by `docker compose up -d` keeps everything.
Only `docker compose down -v` deletes the volumes, which wipes the database and the photos.

## Pages and URLs

| Page | What you can do there |
|---|---|
| `/` | The board: an up next post with a countdown, slot bar and a shortcut into that look; the closet with category chips; wedding boards with photo collages; and every piece pinned in a masonry grid with an Equip button that adds it to the up next look |
| `/weddings` | Upcoming and past weddings as board tiles with photo collages; add or edit a wedding, delete one with a confirmation that says how many events go with it |
| `/weddings/[weddingId]` | Wedding details and its events in date order; add or edit events (dates must stay inside the wedding's range), delete events or the whole wedding |
| `/weddings/[weddingId]/events/[eventId]` | Look builder as a game loadout: the outfit photo in a Mughal arch, one tile per slot (Outfit, Jewelry, Shoes, Bag, Dupatta, Other) with wear rarity, freshness / repeats / slots stats, achievement seals, and the repeat warning before a repeat outfit saves |
| `/closet` | Your closet as a pin board: every piece on its own card with photo, fabric label and wear hashtags; filter with the category chips, Edit and Delete on each pin, add or edit items with a photo upload, delete unused items |
| `/stats` | Season stats: the five most worn items and everything not planned for any event |

## API routes

All routes are route handlers under `app/api`. Validation errors return `400` with
`{ error, fields }`; other errors return `{ error }`; deletes return `204`.

| Method | Path | What it does |
|---|---|---|
| GET | `/api/weddings` | List weddings sorted by start date, each with its event count |
| POST | `/api/weddings` | Create a wedding |
| GET | `/api/weddings/[weddingId]` | One wedding with its events and each event's look |
| PATCH | `/api/weddings/[weddingId]` | Edit a wedding; rejects new dates that would leave existing events outside the range |
| DELETE | `/api/weddings/[weddingId]` | Delete a wedding; its events and looks cascade, items survive |
| GET | `/api/weddings/[weddingId]/events` | List the wedding's events sorted by date, then start time |
| POST | `/api/weddings/[weddingId]/events` | Create an event inside the wedding's date range |
| GET | `/api/events/[eventId]` | One event with a wedding summary and its look items |
| PATCH | `/api/events/[eventId]` | Edit an event; the date is re-checked against the wedding's range |
| DELETE | `/api/events/[eventId]` | Delete an event; its look links go, items survive |
| POST | `/api/events/[eventId]/items` | Add an item to a look; returns a 200 warning before saving a repeat outfit in the same circle (resend with `confirm: true` to save), 409 for duplicates or a full outfit slot |
| DELETE | `/api/events/[eventId]/items/[itemId]` | Remove an item from a look |
| GET | `/api/items` | List items with wear history (`usedAt`, `plannedWears`); filter with `?category=` and search with `?q=` |
| POST | `/api/items` | Create an item; `photoFileName` must come from a completed upload |
| GET | `/api/items/[itemId]` | One item with its wear history |
| PATCH | `/api/items/[itemId]` | Edit an item; changing the category is blocked with 409 while it is used at any event; replacing a photo deletes the old file |
| DELETE | `/api/items/[itemId]` | Delete an unused item and its photo file; 409 with a "Worn at ..." message if it is used at any event |
| POST | `/api/uploads` | Upload a photo (multipart form field `file`); JPG, PNG or WebP only, 5 MB max; stores it as `uuid.ext` and returns the name |
| GET | `/api/uploads/[fileName]` | Serve a photo with the right content type; strict name checks block path traversal |
| GET | `/api/stats` | Most worn (top five by planned wears) and never worn items |

## Try the two main workflows

The seed data gives you two weddings that share the "college friends" circle: Priya and
Arjun (June 2026, San Jose) and Meera and Rohan (January 2027, Austin). The green silk
saree is already planned for Priya and Arjun's Wedding Ceremony and Meera and Rohan's
Reception.

Workflow A — stock the closet:

1. Open `/closet`. Every seeded item is pinned on the masonry board; filter
   with the category chips and use the Edit and Delete pills on each pin.
2. Click "Add item", fill in a name and category, pick a photo, and save. The new pin appears on the board with its photo.
3. Click "Edit" on the pin — change the color or notes and save.
4. Now try to delete "Green silk saree". The app blocks it with a 409 message: it is worn
   at Priya and Arjun's Wedding Ceremony and one more event, so you must remove it from
   those looks first.

Workflow B — plan a wedding's looks with repeat protection:

1. Open `/weddings` and click "Add wedding". Use the circle "college friends" so it matches
   the seed weddings, and pick start and end dates.
2. Open the new wedding and add an event (for example a Sangeet) inside those dates.
3. Open the event to get to the look builder.
4. Pick the "Pink paisley co-ord set" as the outfit. It was worn at Priya and Arjun's
   Sangeet, which has the same circle, so the repeat warning appears listing that event:
   "Pick another" saves nothing, "Wear anyway" saves it with `confirm: true`. If you pick
   an outfit nobody in that circle has seen, such as the "Plum printed kurta set", it
   saves right away with no warning.
5. Add accessories the same way — jewelry, shoes, a bag. Accessories never trigger the
   warning, and more than one is allowed per look.
6. Check the loadout as you go: the slot tiles show each piece's rarity
   (FRESH, WORN ONCE or WORN OFTEN, by how many other events it was worn
   at), the stats box counts freshness (first wears as a percentage of the
   look), repeats in this crowd and filled slots out of 5, and the
   achievement seals unlock for a look with no repeats, all five main
   slots filled, or all fresh pieces. Then open `/stats` to see the most
   worn and never worn lists.

## Checks

```bash
npm run lint                   # ESLint
npm run build                  # production build and TypeScript check
bash scripts/api-check.sh      # API smoke checks
```

`scripts/api-check.sh` needs the app running on http://localhost:3000 with the seed data
loaded (the saree checks depend on it). The script creates its own temporary weddings,
events and items, then deletes them, so it is safe to re-run. It covers the weddings CRUD
including date-order checks, the events CRUD including the date range and start time rules,
the look builder including duplicates, the outfit slot and the repeat warning with circle
normalization, the items CRUD including 409 protection, photo upload and serving including
type, size and path traversal, and the stats route.

## Project structure

```
app/            Next.js App Router: pages, layout and global styles
app/api/        Route handlers: the whole JSON API (weddings, events, items, uploads, stats)
components/     Shared React components (Window, forms, cards, dialogs, icons)
lib/            Helpers: prisma client, validation, serialization, uploads, dates, circle, api fetch
prisma/         Schema, migrations, seed script and seed photos
scripts/        api-check.sh smoke checks with their fixtures
docs/           PLAN.md, the original build plan
```

## Known limits

- Circle matching normalizes text only (trims, collapses spaces, lowercases). "College
  friends" will not match "CU besties", and a typo silently creates a new circle. The
  circle input suggests existing circles as you type, but cannot stop synonyms.
- The repeat warning only recognizes the exact same saved item. The same lehenga entered
  twice as two items will never trigger the warning.
- Confirmations are one-time. Wearing an outfit "anyway" leaves no record, and later edits
  (like changing a wedding's circle) never re-check past decisions.
- There is no outfit swap. Replacing an outfit means removing it (the event briefly has no
  outfit) and then adding the new one: two separate actions.
- Warnings are not atomic. State can change between the warning and the confirm; slot and
  duplicate checks re-run on confirm, but the repeat warning is skipped by design.
- Deleting a wedding cascades its events and looks, so items lose their "worn at" history
  and the stats change silently.
- Photo uploads left unattached to an item stay on disk, and `/api/uploads` has no
  authentication — fine locally, risky if the app were ever exposed to the internet.
- Events have a date and an optional start time only: no duration, no timezone. Two events
  on the same date and time sort by their id.
- Stats count planned wears (past and future events), so the "most worn" list shifts as
  events are added or removed during the season.
- The 5 MB photo limit is enforced by the app itself; a reverse proxy added later could cap
  request bodies lower.

