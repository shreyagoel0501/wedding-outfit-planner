# Wedding Season Outfit Planner — Build Plan

One user, no login. A season of Indian weddings → weddings → events → looks built from a
personal closet of items with photos. Core safety net: warn before repeating an outfit in
front of the same circle.

## 1. Stack & conventions

- Next.js 16 App Router, TypeScript, React, Tailwind CSS v4 (`@import "tailwindcss"` in globals.css).
- All data access through route handlers in `app/api/**`. Pages are client components that call
  `/api/*` only, via a `lib/api.ts` fetch helper. No Prisma imports outside route handlers.
- Prisma 7: generator `prisma-client`, output `../lib/generated/prisma`; runtime client is a
  singleton in `lib/prisma.ts` using `PrismaPg` from `@prisma/adapter-pg`. `prisma.config.ts`
  loads `DATABASE_URL` from the environment (dotenv); the `datasource` block has only
  `provider = "postgresql"`, no url.
- Validation: hand-written functions in `lib/validation.ts` (no zod). Handlers validate input
  and return `400 { error, fields? }`.
- Error envelope: `{ "error": "message" }`. Deletes return `204`.
- Docker Compose: services `app` + `db` (postgres:17), named volumes `pgdata` and `uploads`,
  host port `5433` → container 5432. App entrypoint runs `prisma migrate deploy` before `next start`.
- `UPLOADS_DIR` env var (default `/app/uploads` in Docker) for photo files.

## 2. Prisma models

```prisma
enum ItemCategory {
  OUTFIT
  JEWELRY
  SHOES
  BAG
  DUPATTA
  OTHER
}

model Wedding {
  id          String   @id @default(uuid())
  coupleNames String
  city        String
  circle      String
  startDate   DateTime @db.Date
  endDate     DateTime @db.Date
  notes       String?
  events      Event[]

  @@map("weddings")
}

model Event {
  id        String   @id @default(uuid())
  weddingId String
  name      String
  date      DateTime @db.Date
  startTime String? // optional "HH:MM", 24h
  dressCode String?
  wedding   Wedding  @relation(fields: [weddingId], references: [id], onDelete: Cascade)
  items     EventItem[]

  @@index([weddingId])
  @@map("events")
}

model Item {
  id            String       @id @default(uuid())
  name          String
  category      ItemCategory
  color         String?
  cost          Decimal?     @db.Decimal(10, 2) // USD
  photoFileName String?
  notes         String?
  events        EventItem[]

  @@map("items")
}

model EventItem {
  eventId String
  itemId  String
  event   Event @relation(fields: [eventId], references: [id], onDelete: Cascade)
  item    Item  @relation(fields: [itemId], references: [id], onDelete: Restrict)

  @@id([eventId, itemId])
  @@index([itemId])
  @@map("event_items")
}
```

Keys and relations:

- PKs are uuid strings (`@default(uuid())`) on Wedding, Event, Item.
- EventItem uses a composite PK `(eventId, itemId)` — the same item cannot be added to the
  same event twice (DB-enforced; API maps the violation to 409).
- `Wedding → Event`: **Cascade** (deleting a wedding deletes its events).
- `Event → EventItem.event`: **Cascade** (deleting an event removes its links; items survive).
- `Item → EventItem.item`: **Restrict** (DB safety net behind the API's friendly 409).
- `@@index([itemId])` speeds the repeat-check lookup; `@@index([weddingId])` speeds event lists.

## 3. API routes

### Weddings

| # | Method & path | Input | Success | Errors |
|---|---|---|---|---|
| 1 | `GET /api/weddings` | – | `200 { weddings: [{ id, coupleNames, city, circle, startDate, endDate, notes, eventCount }] }` | – |
| 2 | `POST /api/weddings` | `{ coupleNames, city, circle, startDate, endDate, notes? }` | `201 { wedding }` | `400` (missing/invalid, endDate < startDate) |
| 3 | `GET /api/weddings/[weddingId]` | – | `200 { wedding, events }` | `404` |
| 4 | `PATCH /api/weddings/[weddingId]` | partial of create input | `200 { wedding }` | `400` (invalid input, endDate < startDate, or the new dates would leave existing events outside the range — message names how many events), `404` |
| 5 | `DELETE /api/weddings/[weddingId]` | – | `204` (cascades events + their links; items survive) | `404` |

### Events

| # | Method & path | Input | Success | Errors |
|---|---|---|---|---|
| 6 | `GET /api/weddings/[weddingId]/events` | – | `200 { events }` (sorted by date, then startTime; missing startTime last) | `404` (unknown wedding) |
| 7 | `POST /api/weddings/[weddingId]/events` | `{ name, date, dressCode?, startTime? }` | `201 { event }` | `400` (invalid input, bad `startTime` format, or date outside the wedding's start/end range), `404` |
| 8 | `GET /api/events/[eventId]` | – | `200 { event, wedding: { id, coupleNames, circle }, items: [{ ...item }] }` | `404` |
| 9 | `PATCH /api/events/[eventId]` | partial of create input | `200 { event }` | `400` (invalid input, bad `startTime`, or new date outside the wedding's range), `404` |
| 10 | `DELETE /api/events/[eventId]` | – | `204` (links removed; items survive) | `404` |

### Look builder (event ↔ item)

| # | Method & path | Input | Success | Errors |
|---|---|---|---|---|
| 11 | `POST /api/events/[eventId]/items` | `{ itemId, confirm?: boolean }` | see below | see below |
| 12 | `DELETE /api/events/[eventId]/items/[itemId]` | – | `204` | `404` |

Route 11 check order:

1. `404` unknown event or item; `400` missing `itemId`.
2. `409` "already in this look" — unique `(eventId, itemId)` violated (pre-check or catch P2002).
3. `409` "event already has an outfit" — item is OUTFIT and the event already has an EventItem
   whose item category is OUTFIT. No swap; the user removes the old outfit first.
4. Repeat check — **only when the item's category is OUTFIT**: find EventItems with the same
   `itemId`, on other events (`eventId != current`), whose wedding's `circle` matches after
   normalization (trim + lowercase). If matches exist and `confirm` is not `true`:
   `200 { warning: true, message, conflicts: [{ eventId, eventName, date, coupleNames, circle }] }`
   — **nothing is saved**. Accessories never reach this step.
5. `201 { eventItem }` — saved (no conflicts, non-outfit item, or `confirm: true`).

### Items (closet)

| # | Method & path | Input | Success | Errors |
|---|---|---|---|---|
| 13 | `GET /api/items?category=&q=` | query filters | `200 { items: [{ ...item, usedAt: [{ eventId, eventName, weddingId, coupleNames, circle, date }] }] }` | – |
| 14 | `POST /api/items` | `{ name, category, color?, cost?, notes?, photoFileName? }` | `201 { item }` | `400` |
| 15 | `GET /api/items/[itemId]` | – | `200 { item, usedAt }` | `404` |
| 16 | `PATCH /api/items/[itemId]` | partial of create input | `200 { item }` | `400`, `404`, `409` if category changes while the item is on any event |
| 17 | `DELETE /api/items/[itemId]` | – | `204` (photo file deleted too) | `404`, `409` if used at any event: "Worn at X's mehndi — remove it from that look first" |

### Photos

| # | Method & path | Input | Success | Errors |
|---|---|---|---|---|
| 18 | `POST /api/uploads` | multipart form-data, field `file` | `201 { photoFileName }` | `400` (type not jpg/jpeg/png/webp, or > 5 MB) |
| 19 | `GET /api/uploads/[fileName]` | – | `200` file bytes with correct `Content-Type` | `404` |

- Stored as `{uuid}.{ext}` in `UPLOADS_DIR`; names are sanitized (no `/`, `..`) to block traversal.
- Replacing an item's photo (route 16 with a new `photoFileName`) deletes the old file.

### Stats

| # | Method & path | Input | Success | Errors |
|---|---|---|---|---|
| 20 | `GET /api/stats` | – | `200 { costPerWear, mostWorn, neverWorn }` | – |

- wears = number of events an item is linked to (group by `itemId` on EventItem), labeled
  **"planned wears"** — past and future events both count, per decision.
- `costPerWear`: items with a cost and ≥ 1 planned wear → `cost / plannedWears`.
- `mostWorn`: top items by planned wears. `neverWorn`: items with zero links.

## 4. Pages & components

All pages are `"use client"` and fetch via `lib/api.ts`.

| Page | Purpose |
|---|---|
| `/` | Home: upcoming weddings (by startDate), season at-a-glance, quick links |
| `/weddings` | Wedding list + create/edit modal; delete asks a `ConfirmDialog` stating how many events will also be deleted |
| `/weddings/[weddingId]` | Wedding info, event cards, add/edit event modal, delete wedding (same `ConfirmDialog`) |
| `/weddings/[weddingId]/events/[eventId]` | Look builder: outfit slot + accessories, item picker, repeat warning dialog |
| `/closet` | Browse view above the grid: one large `DressForm` with ‹ › arrow buttons to flip through items in the selected tab; below it, item grid, category filter tabs, add/edit item modal with photo upload |
| `/stats` | Cost per wear, most worn, never worn |

Shared components (`components/`):

- `lib/api.ts` — `apiFetch` wrapper: parses JSON, throws on `{ error }`, passes `{ warning }` payloads through.
- `Window` — the reusable early-2000s app-window box: beveled pink/purple border, title bar with
  the title in the pixel font and small minimize/maximize/close squares (close doubles as the
  dismiss action when the window is a dialog).
- `PixelButton` — chunky bordered button with a hard shadow and a pressed-in active state.
- `ErrorDialog` — small modal `Window` titled "Error" for all API errors, 409 messages, and the
  repeat warning (replaces toasts).
- `DressForm` — SVG dress-form silhouette with the item's photo clipped inside it (`clipPath`);
  plain silhouette placeholder when there's no photo. Used large in the closet browse view and as
  the thumbnail in `ItemCard`.
- `PhotoUploader` — file input + preview, client-side type/size pre-check, POSTs `/api/uploads`, hands `photoFileName` to the form.
- `WeddingForm`, `EventForm`, `ItemForm` — modal forms inside a `Window`, using `lib/validation.ts`
  for client-side checks; `WeddingForm` fills an HTML `datalist` with existing circles (fetched
  from `GET /api/weddings`) so circles are suggested as you type.
- `RepeatWarningDialog` — rendered as an `ErrorDialog`; lists conflicts ("Worn at Priya and
  Arjun's sangeet — college friends"); "Wear anyway" (`PixelButton`) resends with `confirm: true`,
  "Cancel" does nothing.
- `ItemPicker` — closet items filtered by category; when the outfit slot is filled, outfit picks are disabled with a hint.
- `WeddingCard`, `EventCard`, `ItemCard`, `CategoryBadge`, `NavBar`, `EmptyState`, `ConfirmDialog`.
- No emojis anywhere; icons are small inline SVGs (hanger, ring, heel, bag, scarf, tag).

## 5. Design

Early-2000s desktop aesthetic, pink and purple palette.

- **Typography**: headings in a pixel font via `next/font/google` — VT323 (Silkscreen as the
  alternative); body text in a readable sans-serif (system stack or Inter via `next/font`).
  Font variables and palette tokens declared in globals.css `@theme`.
- **Windows**: every card/panel is a `Window` — flat fill, beveled outset border, title bar with
  the title plus minimize/maximize/close squares on the right.
- **Buttons**: `PixelButton` — thick border, hard offset shadow, shifts when pressed.
- **Errors and the repeat warning** show as small "Error" `Window` dialogs (`ErrorDialog`),
  centered over the page, message + `PixelButton`s.
- **DressForm**: the SVG dress-form clip gives every photo the same boutique silhouette
  regardless of aspect ratio.
- **Icons**: simple inline SVGs; no emojis anywhere.

## 6. Two main workflows

### A. Stock the closet

1. Go to `/closet` → "Add item".
2. Fill name, category, color, cost, notes; pick a photo → `PhotoUploader` POSTs to
   `/api/uploads` and the form holds the returned `photoFileName`.
3. Save → `POST /api/items` → card appears in the grid with its thumbnail; category tabs filter.
4. Later: edit (route 16 — replacing the photo deletes the old file) or delete (route 17 —
   blocked with a 409 in an `ErrorDialog` if used at any event).

### B. Plan a wedding's looks with repeat protection

1. `/weddings` → "Add wedding": couple names, city, circle, start/end dates → route 2.
2. Open the wedding → add events (Mehndi, Sangeet, Wedding, Reception) with dates, optional start
   times, and dress codes → route 7.
3. Open an event → pick an outfit in the ItemPicker:
   - Repeat in the same circle → `RepeatWarningDialog` lists the conflicting events;
     "Wear anyway" re-sends with `confirm: true` (saved), "Cancel" saves nothing.
   - Outfit slot already filled → 409 in an `ErrorDialog`: remove the existing outfit first.
4. Add accessories the same way — no warnings, multiple allowed.
5. Attempting to delete an item used on any event shows the 409 message naming where it's worn.
6. Deleting a wedding asks for confirmation with the number of events that will also be deleted.

## 7. Build order

1. Scaffold Next.js 16 (TS, App Router, Tailwind v4, no `src/`); ESLint passes.
2. `docker-compose.yml` (db postgres:17 on host port 5433, `pgdata` volume; app service) + `Dockerfile`; `.env` with `DATABASE_URL` → `localhost:5433`.
3. Prisma: `prisma.config.ts` (dotenv), `prisma/schema.prisma`, initial migration, `lib/prisma.ts`
   singleton (PrismaPg). Commit 4–6 sample item photos in `prisma/seed-photos/`; the seed script
   copies them into `UPLOADS_DIR` and sets `photoFileName`, so a fresh setup shows real images.
   Seed 2 weddings that share a circle (repeat warning demoable right away), 4+ events, 6+ items,
   including an outfit used at both weddings.
4. `lib/validation.ts`, circle normalization helper, `lib/api.ts` client helper.
5. Routes 1–5 (weddings CRUD); create `scripts/api-check.sh` with curl checks for the main success and error cases.
6. Routes 6–10 (events CRUD) → extend `scripts/api-check.sh` (incl. date-range 400s, `startTime` validation).
7. Routes 13–17 (items CRUD) → extend `scripts/api-check.sh`.
8. Routes 18–19 (upload + serve); mount `uploads` volume; verify round-trip and 400s → extend `scripts/api-check.sh`.
9. Routes 11–12 (look builder): outfit-slot 409, duplicate 409, repeat warning + confirm → extend `scripts/api-check.sh` incl. circle normalization ("College Friends" vs "college friends ").
10. Route 20 (`/api/stats`) → extend `scripts/api-check.sh`.
11. App shell: `NavBar`, layout, `/` home.
12. `/weddings` + wedding detail page (forms, cards, modals).
13. `/closet` (grid, tabs, `ItemForm`, `PhotoUploader`).
14. Look builder page (`ItemPicker`, `RepeatWarningDialog`).
15. `/stats`.
16. Delete flows with 409 messaging, empty/loading states.
17. Final `docker compose up --build` smoke test: migrate deploy on boot, seed loads real photos, rebuild container, verify data + photos persist via named volumes.
18. README: what it is, Docker setup, `.env`/ports, seed data, `scripts/api-check.sh`, feature walkthrough.
19. Docs diagrams matching the real code: Mermaid system architecture (browser → API routes →
    Prisma → Postgres, uploads volume) and Mermaid ER diagram of the four tables.

## 8. Unclear or risky in the rules

1. **Circle matching is normalization-only.** "College friends" won't match "CU besties"; a
   typo silently creates a new circle. The `datalist` of existing circles reduces typos but
   can't stop synonyms.
2. **Warning recognizes only the same saved Item.** The same physical lehenga entered twice as
   two Item records will never trigger the warning.
3. **Confirmations are one-time.** Wearing an outfit "anyway" leaves no record, and later edits
   (e.g., changing a wedding's circle) never re-check past decisions.
4. **No outfit swap.** Replace = remove (event briefly has no outfit) then add; two requests, per your decision.
5. **Confirm isn't atomic.** State can change between warning and confirm; single user makes this unlikely. Slot/duplicate checks re-run on confirm, but the repeat warning is skipped by design.
6. **Deleting a wedding** cascades events and links, so items lose "worn at" history and stats (cost per wear) silently change.
7. **Orphan photo files**: uploads abandoned before saving an item stay on disk (no cleanup); also `/api/uploads` is unauthenticated — fine locally, risky if ever exposed.
8. **Events are date + optional HH:MM** — enough for sorting, but no duration or timezone
   semantics; two events on the same date and time sort by id.
9. **Stats use planned wears** (past + future events, per decision), so cost per wear and "most
   worn" shift as events are added or removed during the season.
10. **5 MB limit** is enforced server-side per file; fine in local Docker, but any reverse proxy in front later may cap request bodies lower.
