# Prompt log and critique: Final Project (Wedding Season Outfit Planner)

All code was written by Viber. I wrote the prompts and ran checks myself after each step. I used Claude as an outside reviewer to read Viber's output, point out problems and suggest checks, but every decision about what to accept or change was mine.

## Prompt log

| # | What I asked Viber | What changed | How I checked | Commit |
|---|---|---|---|---|
| 1 | Write a plan in `docs/PLAN.md` (no code): app idea, fixed tech stack, the four tables, the rules (one outfit per event, repeat warning, blocked delete, photo limits) and what the plan must cover | Nothing. Viber's answer was cut off while it was still thinking, and no file was written | Checked the folder: it was empty | none |
| 2 | Write the plan now, with my decisions on the open questions (Prisma 7 setup, uuid ids, date-only fields, USD cost, category enum, circle matching that ignores case and spaces, 409 for outfit swap and for category change, photo cleanup, hand-written validation, client pages, page list, `/api/stats`, Docker ports and volumes) | `docs/PLAN.md` (246 lines): models, 20 API routes with status codes, pages, components, two workflows, build order, risks | Read the full plan; checked every decision made it in | 6f7e4ef |
| 3 | Update the plan: add a Design section (early-2000s windows, pixel headings, ErrorDialog, DressForm, closet browse arrows), seed photos, event start time and date-range rules, circle suggestions, "planned wears", wedding delete confirmation, test script, README and diagram steps | `docs/PLAN.md` (290 lines) | Read the diff; all 7 changes present | 6f7e4ef |
| 4 | Build step 1: set up Next.js 16 with TypeScript, Tailwind v4, ESLint, no src folder; placeholder home page; update `.gitignore` | Project scaffold, `app/page.tsx` placeholder, `.gitignore` | `npm run lint` and `npm run build` pass; placeholder shows at localhost:3000. Noticed Viber removed the last newline in `docs/PLAN.md` and reverted it; noticed `.env*` in `.gitignore` would also hide `.env.example` | d19fb3f |
| 5 | Build step 2 (adjusted): add only the Postgres 17 database in Docker Compose (port 5433, `pgdata` volume, healthcheck), `.env.example`, fix `.gitignore` for `.env.example`, `db:up`/`db:down` scripts. I moved the app service to after Prisma because the app container needs Prisma to run migrations | `docker-compose.yml`, `.env.example`, `.gitignore`, `package.json` | `docker compose ps` shows db healthy on 5433; `git check-ignore` confirms `.env` is ignored and `.env.example` is not | 58bcb37 |
| 6 | Build step 3: install Prisma 7 with the pg adapter, write `prisma.config.ts` and the schema from the plan, create the `init` migration, a Prisma client singleton, and a seed (2 weddings sharing the "college friends" circle, events inside each wedding's dates, 8 items, one outfit used at both weddings, one item unused). Photos moved to the upload step | `prisma.config.ts`, `prisma/schema.prisma`, `prisma/migrations/..._init`, `lib/prisma.ts`, `prisma/seed.ts`, npm scripts | Read the migration SQL (CASCADE on events and event links, RESTRICT on items). Ran the seed twice: still 2 weddings, 6 events, 8 items, 11 links, so no duplicates. Looked at the data in Prisma Studio. Lint and build pass | de1a91b |
| 7 | Build steps 4 and 5: validation helpers (`lib/validation.ts`, circle normalizer, date helpers that send dates as "YYYY-MM-DD"), client fetch helper, wedding API routes 1 to 5 with 400/404/500 handling, and `scripts/api-check.sh` (bash + curl, PASS/FAIL, cleans up after itself). Told Viber to read the Next.js 16 route handler docs first. Viber stopped partway once and I let it continue | `lib/validation.ts`, `lib/circle.ts`, `lib/dates.ts`, `lib/serialize.ts`, `lib/api.ts`, `app/api/weddings/route.ts`, `app/api/weddings/[weddingId]/route.ts`, `scripts/api-check.sh` | api-check 11/11 pass; lint and type check pass. Then tested a case the script didn't cover: PATCH with blank couple names and city returned 200 and saved empty values (see critique 3) | 2516499 |
| 8 | Fix the PATCH bug: in edit mode a sent required field must still be non-empty, null is rejected for required fields, friendly error labels; add 4 checks to api-check.sh that prove bad patches change nothing | `lib/validation.ts`, `scripts/api-check.sh` | api-check 16/16 pass. Also tried null start date (400), empty body (400), array body (400), city with extra spaces (trimmed and saved) | 2516499 |
| 9 | Build step 6: event API routes 6 to 10 with event validation (date must fall inside the wedding's dates, "HH:MM" start time). I told Viber about the wedding PATCH bug so it wouldn't repeat it, and listed 14 new checks, including a cascade check (delete a wedding, its event is gone) | `app/api/weddings/[weddingId]/events/route.ts`, `app/api/events/[eventId]/route.ts`, `lib/validation.ts`, `lib/serialize.ts`, `scripts/api-check.sh` | api-check 35/35 pass; lint and type check pass. Checked the seed wedding's events come back in date and time order, the event detail includes its wedding and linked items, and "7:30" is rejected | 15714bf |
| 10 | Build step 7: item (closet) API routes 13 to 17 with item validation (category in any letter case, cost 0 to 100000 with at most 2 decimals), search and category filter, "where it's worn" list and planned wears on each item, 409 for changing the category of an item in use, 409 naming the event when deleting an item in use (plus a P2003 safety net). Photos left for the upload step. Viber stopped once; I had it continue | `app/api/items/route.ts`, `app/api/items/[itemId]/route.ts`, `lib/validation.ts`, `lib/serialize.ts`, `scripts/api-check.sh` | api-check 63/63 pass (no skips); lint and type check pass. Tried cost "12" as a string (400), 1e3, 0.1, 19.99 and category " bag " (all saved correctly), and checked the seed lehenga lists both weddings where it's worn | 293e870 |
| 11 | Build step 8: photo upload and serving (routes 18 and 19) and `photoFileName` on items. Strict file names (uuid + extension), real file type checked from the first bytes (not the name), 5 MB limit, old photo deleted only after the database update succeeds, photo deleted when its item is deleted, a blocked delete leaves the photo alone. Test fixtures plus 15 new checks | `lib/uploads.ts`, `app/api/uploads/route.ts`, `app/api/uploads/[fileName]/route.ts`, item routes, `scripts/api-check.sh`, `scripts/fixtures/` | api-check went from 63 passing to 2 passed, 81 failed: every route returned 500 (see critique 4) | fdfaa32 |
| 12 | Fix: remove `export const runtime = "nodejs"` from both upload routes (not allowed with `cacheComponents`). From now on Viber runs `npm run build` as well as lint before reporting | `app/api/uploads/route.ts`, `app/api/uploads/[fileName]/route.ts` | api-check 88/88 pass, build passes. Read the upload code: path traversal blocked by the name pattern, size checked before reading, cleanup order correct | fdfaa32 |
| 13 | Update the seed to use 6 photos of my own outfits (cropped to the outfit, location data removed): new item list, photos copied into the uploads folder under uuid names, old seed copies deleted before reseeding, originals never touched, links with at most one outfit per event and the green saree at both weddings for the repeat warning demo. Point the in-use checks at the saree and add a check that its photo is served | `prisma/seed.ts`, `prisma/seed-photos/` (6 JPGs), `scripts/api-check.sh` | Ran the seed 3 times: uploads folder stays at 6 files. Saree photo opens at its URL as image/jpeg. api-check 88 passed, 1 failed: the new photo check got a 308 | 3d0a17e |
| 14 | Fix the test script: it read the saree's photo name from the PATCH 409 response instead of the search response, so it requested `/api/uploads/` with no file name. Save the name right after the search and fail clearly if it's empty | `scripts/api-check.sh` | api-check 89/89 pass; build passes | 3d0a17e |
| 15 | Build step 9: look builder API (routes 11 and 12). Check order: 400/404, 409 duplicate (pre-check plus P2002 safety net), 409 if the event already has an outfit, then the repeat warning for outfits only (same item, other events, same circle after normalizing). The warning returns 200 and saves nothing; `confirm: true` saves with 201. Accessories never warn. 23 new checks using the seed data | `app/api/events/[eventId]/items/route.ts`, `app/api/events/[eventId]/items/[itemId]/route.ts`, `lib/validation.ts`, `scripts/api-check.sh` | Read the code: check order matches the plan, `confirm: "yes"` rejected, nothing saved on a warning (checked with a GET), messy circle "  College   FRIENDS " still matches "college friends". Lint clean, build passes, api-check 115/115 | 0d78c14 |
| 16 | Build step 10: stats API (route 20). Planned wears counted with one grouped query; cost per wear (lowest first), top 5 most worn, never worn. Must show as dynamic in the build so stats are never stale. 18 new checks, with the stats JSON split into its three lists so a check can't match the wrong list | `app/api/stats/route.ts`, `lib/serialize.ts`, `scripts/api-check.sh` | Read the code: one query for counts (not one per item), no-cost items skipped in cost per wear, empty closet returns empty lists. Build shows `/api/stats` as dynamic. Saree = 2 wears at $90 matches the seed by hand. Lint clean, api-check 133/133 | 62b44bc |
| 17 | Build step 11: run the whole app in Docker Compose. Dockerfile (node:24-alpine, placeholder DATABASE_URL only for prisma generate, migrate deploy on start, seed never automatic because it wipes data), .dockerignore (no .env, no local uploads, keep seed photos), app service on the named `uploads` volume, waits for a healthy db | `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `.env.example` | Checked inside the container: no `.env` in the image, `UPLOADS_DIR=/app/uploads`, 6 seed photos on the volume. api-check 133/133 against the container. Persistence: `docker compose down` (no -v) then `up`, seed data and the saree photo were still there | e2a5567 |
| 18 | Build step 12: app shell and shared early-2000s components (Window, PixelButton, ErrorDialog, ConfirmDialog, EmptyState, CategoryBadge, NavBar, SVG icons) and the home page (upcoming weddings, season at a glance, quick links) | `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `components/*` | Opened it in the browser: everything worked and loaded the seed data, but the look was flat, dark purple and pale lavender, closer to an old office program than the pink preview I approved. Showed myself 3 style options and picked "bubblegum stickers" | adaad13 |
| 19 | Restyle only (no behavior changes): bubblegum palette with exact colors in one place, rounded sticker cards with a hard lilac shadow, pill buttons and nav, pink "Error" pop-up title bar, pastel category pills, subtle SVG sparkles. Required white-on-pink button text to pass 4.5:1 contrast | `app/globals.css`, `components/*`, `app/layout.tsx` | Checked in the browser at desktop and 375px: matches the mockup, no sideways scroll, nav wraps. White on #D4117A passes contrast; pink headings are large text. Lint and build pass. Noted for polish: dialogs don't trap or restore keyboard focus | adaad13 |
| 20 | Build step 13: weddings pages (workflow B steps 1-2 and 6): list with past section, wedding detail with events and each event's look, WeddingForm (circle suggestions) and EventForm modals with client and server field errors, delete confirms with real counts. Small API change: wedding GET now includes each event's items in one query | `app/weddings/...`, `components/WeddingForm.tsx`, `components/EventForm.tsx`, cards, `app/api/weddings/[weddingId]/route.ts`, `scripts/api-check.sh` | Read the code and clicked through it: add wedding saves and appears, wedding page shows wedding + events + each look's items (3 tables), bad id shows a friendly not-found. Lint, build, api-check 135/135. Found 4 problems (next row) | 812c61b |
| 21 | Fix 4 problems I found by testing the weddings pages in the browser: (1) at phone size the form was taller than the screen and Save was unreachable; (2) an empty date said "must be a real date in YYYY-MM-DD format" instead of "is required"; (3) focus stayed on Save after a failed save; (4) dialogs didn't trap or restore focus, the page behind stayed reachable, and Escape on an error popup also closed the form under it (losing typed input). Also 12-hour times on cards | `components/DialogModal.tsx`, `lib/validation.ts`, `lib/dates.ts`, `components/WeddingForm.tsx`, `components/EventForm.tsx`, `components/EventCard.tsx` | Retested at 375x667: dialog fits and its body scrolls, empty dates say "Start date is required", focus moves to the first error, the page behind is inert, Escape closes the form and focus returns to Add wedding, times show 4:00 PM. Lint, build, api-check 135/135 | 812c61b |
| 22 | Build step 14: closet page (workflow A). SVG DressForm with the photo clipped inside the torso (unique clip id per form, fallback when a photo fails), browse view with arrows and arrow keys, category tablist, item grid, ItemForm (cost sent as a number, category locked for items in use) and PhotoUploader (type and 5 MB check before upload), blocked delete shown in the error popup | `app/closet/page.tsx`, `components/DressForm.tsx`, `components/ItemCard.tsx`, `components/ItemForm.tsx`, `components/PhotoUploader.tsx`, `components/CategoryBadge.tsx` | Read the code: unique clipPath ids, real tablist with arrow keys, aria-live on the browse name, cost converted to a number or null, 409 on delete goes to the ErrorDialog. Lint, build, api-check 135/135. Then tested it by hand in the browser (see notes) | 725d46a |
| 23 | Redesign after testing: the outfit photos looked bad clipped inside the dress form (full-length photos with a room behind me, so the torso shape cut off sleeves and hems). Compared 3 frames using one of my real photos (polaroid, trading card, photo viewer window) and picked the trading card. New ItemTradingCard shows the whole photo (3:4, object-fit cover) with category, cost and wears; the dress form stays as the placeholder for items without a photo | `components/ItemTradingCard.tsx`, `components/DressForm.tsx`, `components/ItemCard.tsx`, `components/PhotoUploader.tsx`, `app/closet/page.tsx` | (pending review) | 725d46a |
| 24 | Closet fixes from testing the trading cards: names were cut off (wrap them, cards in a row stay level), remove cost from the card (keep it for stats), and show which events an item is worn at ("Meera's Reception" pills on the card, browse list grouped by wedding). Accessory photos added through the app's own upload form, not the seed folder, because they're store photos and the repo is public | `components/ItemTradingCard.tsx`, `app/closet/page.tsx` | (pending review) | 725d46a |
| 25 | Full restyle to an elegant Indian shaadi-card look with a Y2K shine, matching an approved reference file (`design/indian-y2k-preview.html`): ivory page, rani pink arched invitation header with gold foil and nav inside, still full-page rangoli, marigold toran, jhumka, side vines, elephants, mehendi cones, dhol player, falling petals; gold chrome windows, rani gel buttons, Cormorant Garamond headings. Restyle only, reduced motion respected | Built by Viber, then discarded before committing: on review the drawn decorations looked childish and stereotyped | Lint, build, 135/135 API checks passed; I reviewed the code and rejected the look | Not committed |
| 26 | Fix 3 layout problems from reviewing the restyle: the toran and jhumka were fixed and covered the top of the page while scrolling (make them scroll away); the floor border, dhol, mehendi bowl and vines covered cards and buttons while scrolling at tablet width (move the floor scene to the end of the page, vines only at lg); input borders under 3:1 contrast (use darker gold) | Not sent: the design it fixed was dropped | - | - |
| 27 | Build step 15: look builder page (workflow B steps 3-4) laid out like a game loadout: outfit shown large, one slot per category (outfit max 1, accessories several, remove buttons), item picker per slot with where each item was worn, RepeatWarningDialog with Pick another / Wear anyway (resends confirm: true), 409s in the ErrorDialog, double-submit guard, loading/404/error/empty states; also gitignore the store-photo folder | Viber stopped before writing the page; one "please continue" prompt finished it. Page and RepeatWarningDialog work: warning, Pick another, Wear anyway, disabled states, focus on Pick another, no sideways scroll at 375px | Lint, build, 135/135 API checks passed. In the browser, "first wears" always showed 0 because it counted the current event as a past wear (fixed in 28) | d103ecc |
| 28 | Fix the "first wears" count on the look builder: a piece is a first wear when it has not been worn at any other event | One-line fix: count a piece when every wear in its history is this event | Lint, build, 135/135 API checks passed; in the browser Teal bandhani now shows "1 first wear" | d103ecc |
| 29 | Build step 16: /stats page using the finished stats API: three summary numbers, cost per wear (cheapest first, money formatted with a new lib/money.ts), top 5 most worn with ranks, never worn list, empty, loading and error states, 375px layout | Built in one go: totals (11 pieces, 12 planned wears, 2 never worn), cost per wear, top 5, never worn; headings and lists right, no sideways scroll at 375px | Lint, build, 135/135 API checks passed. In the browser the 2-wear line read "$30.00 over 2 wears", which sounds like $30 total (fixed in 30) | 736f4e3 |
| 30 | Remove cost from the whole app (my decision: cost is not part of planning outfits): drop the Item.cost column with a new migration, remove it from seed, validation, serializers, stats API (now { mostWorn, neverWorn }), item form, stats page (Cost per wear section and lib/money.ts gone), api-check (cost checks removed, new "no cost key" checks) and PLAN.md | Done in one go: migration drops items.cost, grep finds no cost left, stats page shows Totals, Most worn, Never worn, item form has no cost field | API checks first failed (37 x 500) because the running dev server still had the old Prisma client; after a restart lint, build and 130/130 API checks passed (7 cost checks removed, 2 "no cost key" checks added) | 736f4e3 |
| 31 | Build step 17: real README (what it is, users, stack, env var table with safe examples, Docker run with auto migrate and seed command, dev run, persistence, pages, API routes, two workflow walkthroughs, checks, structure, limits) plus a Mermaid architecture flowchart and a Mermaid ERD that must match schema.prisma; docs only, code wins over PLAN.md | First send never reached Viber (it was still answering prompt 30); resent. 293-line README with all 15 sections; both Mermaid diagrams render; routes, env vars, commands and ERD match the code | I checked it against the seed: it said all 11 items have photos (only the 6 outfits do), and workflow B told the grader to add the saree to Meera's Reception, where it already is (that gives a 409, not the repeat warning). The architecture diagram also drew the pages-to-API arrow twice (fixed in 32) | 3dec722 |
| 32 | README fixes from checking it against the seed: say only the 6 outfits have photos, correct where the saree is planned, rewrite workflow B so the repeat warning comes from picking the Pink paisley set (worn at Priya and Arjun's Sangeet) for the new same-circle wedding, and remove the duplicate pages-to-API arrow | All 4 fixed: photo count, saree events, workflow B now uses Pink paisley on the new same-circle wedding (with Plum as the no-warning case), duplicate arrow removed | I re-read the changed parts against the seed, and both diagrams still render | 3dec722 |
| 33 | Visual pass part 1 (foundation), using the locked reference design/royal-game-preview.html: rename the theme tokens to the new palette (ivory, maroon ink, gold, rani, emerald, lapis), swap fonts to Rozha One, Tiro Devanagari Hindi, Space Grotesk and VT323, add the jaali background, a HUD header with [1]-[4] key tabs, the gold double rule and the inlay strip, and restyle the shared components, dialogs and the home and weddings pages. Restyle only: behavior, props and API stay the same | Done in one go: new palette tokens (no old names left), the four fonts, jaali background, HUD tabs with working 1-4 keys, double rule and inlay strip, gold-framed panels, gold and rani pills, notched dialogs; home and weddings look like the reference, no sideways scroll at 375px | Lint, build, 130/130 API checks passed; I checked home, weddings, a wedding page, the delete dialog (rani Confirm) and the closet in the browser. Noted for later: past weddings are faded to 60% opacity, which makes their text too light to read | 03f7de2 |
| 34 | Visual pass part 2, moved up after I said the restyled home page looked nothing like the preview: the home page becomes the Board from the reference (Up next post with countdown, slot bar and Open loadout, category chips, wedding boards with 3-photo collages, masonry pin grid with sewn fabric labels and hashtag function names, Equip button that adds the piece to the up-next event with the usual repeat warning), a shared SilkTile for accessories without photos, and the HUD "LOOKS STYLED" meter with the repeats pill | Home now looks like the preview board: Up next Haldi with "in 44 days", slot bar, Devanagari, wedding collages, masonry pins with sewn labels and hashtags, silk tiles, HUD meter 6/6 with the repeats pill; Equip added the heels to the Haldi and showed the outfit-slot error for a second outfit | Lint, build, 130/130 API checks passed. In the browser: the past wedding card said "No functions planned" with only silk tiles (it only loaded weddings that hadn't ended), the pill said "1 repeats", Equip buttons had no item name for screen readers, outfits could be equipped into a full outfit slot only to get an error, and on phones the pins were one huge column (fixed in 35) | 3fdad17 |
| 35 | Board fixes from testing: load every wedding so past boards show their functions and photos, "1 repeat" singular, Equip gets an aria-label with the item and event, outfits show "Outfit slot full" instead of Equip when the up-next look has an outfit, two pin columns on phones | All 5 fixed: Priya and Arjun's board shows "Mehndi, Sangeet, Wedding Ceremony · June 2026", "1 repeat", Equip labels like "Equip Kundan jhumkas for Haldi", outfit pins say "Outfit slot full", two pin columns on phones | Lint, build, 130/130 API checks passed; I checked each fix in the browser | 3fdad17 |
| 36 | Visual pass part 3: the look builder as the game loadout (LEVEL N OF M header with Devanagari, outfit in the Mughal arch with a sewn label, notched slots with FRESH / WORN ONCE / WORN OFTEN, freshness, repeats and slots stats, three achievement seals with an unlock chip, inventory strip, SilkTile for accessories); same behavior, README updated | Viber stopped after adding only the CSS; one "please continue" prompt finished the page. Loadout matches the reference: LEVEL 2 OF 3 header with संगीत, outfit in the arch with a sewn label, slot tiles with FRESH, stats box, seals, inventory strip; the repeat warning, Wear anyway and Remove still work | Lint, build, 130/130 API checks passed. In the browser: adding Kundan jhumkas counted as a repeat and locked "No repeats in this crowd", but only outfits count as repeats in the API and the header (accessories never warn); Remove buttons had no item name for screen readers; on phones the arch filled the whole screen and the header repeats pill was cut off at the edge (fixed in 37) | ed25a38 |
| 37 | Loadout fixes from testing: repeats count only outfits (same rule as the API and the header), Remove buttons get "Remove NAME" labels, smaller arch on phones, the header repeats pill wraps instead of being cut off | All 4 fixed: jhumkas no longer count as a repeat (REPEATS stays 0, seal stays unlocked), Remove buttons say "Remove Kundan jhumkas", the arch is 260px on phones, the header pill wraps onto its own line | Lint, build, 130/130 API checks passed; I checked each fix in the browser and removed my test jhumkas | ed25a38 |
| 38 | Visual pass part 4 (last): shared PinCard and WeddingBoardCard pulled out of the home page; closet becomes a pin board with chips and Edit/Delete pills (the arrow-button browse view is removed); weddings list as board cards; event cards with Devanagari names and look thumbnails; stats as a stats box, ranked most worn and never-worn pins; unused old components removed; README and PLAN updated | Done in one go: PinCard, WeddingBoardCard and lib/board.ts shared; closet is a pin board with chips and named Edit/Delete pills; weddings list as board cards; event cards with Devanagari; stats with a stats box and ranked list; DressForm, ItemCard, ItemTradingCard and WeddingCard deleted (about 1,000 lines gone) | Lint, build, 130/130 API checks passed; deleting the saree still shows the 409 "Worn at ..." message, the edit form opens, and closet and wedding pages have no sideways scroll at 375px. Bug: accessory thumbnails on the wedding page and the stats page were blank boxes because SilkTile had no height there; event cards also showed only the outfit name; the stats totals were small (fixed in 39) | b4414df |
| 39 | Last restyle fixes: SilkTile fills small thumbnails (wedding page and stats were blank), event cards list every piece name, bigger stats totals | All 3 fixed: silk tiles now fill the thumbnails on the wedding page and stats, Haldi lists "Magenta gota kurta, Gold embellished juttis, Pink potli bag", stats totals are 36px Rozha One | Lint, build, 130/130 API checks passed; I checked each fix in the browser | b4414df |
| 40 | Fix from my own testing: I could not find how to edit my closet pieces. The Edit and Delete pills only appeared when hovering over a pin on a laptop, and clicking the photo did nothing. Make them always visible on the closet page and make clicking the photo open the edit form | Edit and Delete now always show on every closet pin; clicking a photo (a real button, "Edit Magenta gota kurta") opens the edit form | Lint, build, 130/130 API checks passed after a Docker rebuild; I clicked a photo with no hovering and the form opened with the current values | f4dcc6a |

## Decisions I made

- Changed the build order: Docker database first, app container after Prisma, because the container runs `prisma migrate deploy` on start.
- Postgres on host port 5433 so it doesn't clash with my Assignment 3 database on 5432.
- Repeat warning returns a warning (nothing saved) and only saves when the user confirms.
- Stats count "planned wears" (past and future events).
- Photo upload and the photo file cleanup are built in one step after the item API, so all photo logic is in one place.
- Seed photos are my own outfits, not internet photos (the repo is public, and store photos are copyrighted). I left out a group photo with friends in it, cropped faces out, and removed the location data.
- Seed photos moved from the Prisma step to the photo upload step, so the seed works before uploads exist.
- Removed cost from the whole app (database column dropped with a new migration). Price wasn't part of planning outfits, and the stats page now shows most worn and never worn only.
- Repeats count outfits only, everywhere: the API only warns for outfits, and the header pill and the look builder use the same rule. Accessories are meant to be re-worn.
- No database transactions: every request writes a single row after validation, and deleting a wedding cascades inside the database, so invalid input can't leave partial data.
- The final visual pass was split into small prompts (foundation, home board, loadout, closet and stats) with a review after each, because Viber stopped partway on big prompts.

## Critique example candidates

### 1. The first planning prompt produced nothing
- **What happened:** my first prompt asked for the plan and a list of risks. Viber spent its whole answer weighing open questions (circle matching, outfit swap, category changes, Prisma 7 config) and was cut off before writing the file.
- **What I changed:** I made those decisions myself and sent them in a second prompt, with a size limit and "don't look up docs".
- **Result:** the plan was written in one try, and every decision appears in it.

### 2. `.env*` would have hidden `.env.example`
- **What happened:** the generated `.gitignore` ignored every file starting with `.env`, so the example file the README needs would never be committed.
- **What I changed:** asked Viber to add `!.env.example`.
- **How I checked:** `git check-ignore -v .env .env.example`.

### 3. Editing a wedding could blank out its required fields
- **What Viber proposed:** `validateWeddingInput` in edit (PATCH) mode skipped the "required" check for every field, so `{"coupleNames": "   ", "city": ""}` passed validation. Viber's own test script passed 11/11 because it never tried this.
- **What I found:** I sent that PATCH with curl. It returned 200, and GET showed the wedding saved with empty couple names and city. Create rejected the same input, so only edit was broken.
- **What I changed:** asked Viber to require non-empty values for any required field that is sent, reject null for required fields, use friendly labels in messages, and add checks to the script that prove the bad patches change nothing.
- **Result:** the same PATCH now returns 400 "Couple names are required", the record is unchanged, and the script passes 16/16.

### 4. One line in the upload route broke the whole app
- **What Viber proposed:** both upload routes started with `export const runtime = "nodejs"`. Viber ran lint, which passed, and reported done.
- **What I found:** my check script went from all passing to 81 failures, including the wedding routes that hadn't changed. Every route returned 500. The dev server's error page said this setting isn't allowed when `cacheComponents` is on in `next.config.ts`, so the app couldn't compile at all.
- **What I changed:** asked Viber to remove the line (Node.js is already the default for route handlers) and to run `npm run build` as well as lint before reporting, since lint can't catch this kind of error.
- **Result:** 88/88 checks pass and the build passes. Lesson: lint passing doesn't mean the app compiles.

### 5. The first UI looked nothing like the design I approved
- What happened: my shell prompt only described the style in words ("pink and purple, beveled windows"). Viber built working components, but chose dark purple title bars, pale lavender and square bevels. It looked like an old office program, not the cute pink preview I had approved.
- How I caught it: I opened the home page in the browser and compared it to the preview instead of trusting the "lint and build pass" report.
- Fix: I compared 3 style options, picked one, and sent a restyle prompt with exact hex colors, shapes and shadow sizes, and told it to change styling only. I also added a contrast rule for white text on pink buttons.
- Lesson: for visual work, give exact values (colors, radius, shadow), not adjectives, and check the result with my own eyes, including at phone width.

### 6. "Lint and build pass" hid four real usability bugs
- What happened: Viber reported the weddings pages as done with every check passing. When I clicked through them myself, I found the form was cut off on a phone (no way to reach Save), empty dates gave a confusing format message, focus didn't move to errors, and pressing Escape on an error popup also closed the form and threw away what I typed.
- How I caught it: I tested in the browser at 375x667, submitted an empty form, and used the keyboard, instead of trusting the automated checks (which only cover the API).
- Fix: one prompt listing each problem, what I saw, and the expected behavior. Retested each one after.
- Lesson: automated API checks don't test the UI; every UI step needs a quick manual test on a phone size and with the keyboard.

### 7. My own design idea didn't survive real photos
- What happened: the dress form (photo clipped inside a mannequin shape) was my idea from the start, and Viber built it correctly. But with my real photos (full-length, room in the background) the shape cut off sleeves and hems and the closet looked bad.
- How I caught it: I looked at the closet with my real seed photos instead of placeholders.
- Fix: I compared three other frames using one of my actual photos, picked a trading card that shows the whole photo, and kept the dress form only as the placeholder for items without a photo, so the idea still has a place.
- Lesson: test a visual idea with real data early; a design that works on a mockup can fail on real content.
- Related decision: I wanted to add store photos for the accessories, but the repo is public, so I uploaded them through the app (gitignored uploads folder) instead of committing them to the seed.

### 8. The look took many rounds, so I gave Viber a reference file
- What happened: after the bubblegum shell was built, I (and a friend I showed it to) found it too pink, too pastel and kiddish for a wedding app. I wanted deeper colors (pink, green, blue, a little yellow), an Indian feel, and still a Y2K shine.
- How I worked it out: I went through about ten rounds of previews before touching the code: color directions, a jhumka, an ivory page, a border, a mandala rangoli made bigger, more detailed and then still and lighter so text stays readable, a dhol player and jewelry redrawn because the first versions looked too geometric, the header moved into a shaadi-card style invitation, then more filled in with elephants, mehendi cones, vines and a flower border.
- Fix: instead of describing the look in words only (which went wrong in critique 5), I saved the final approved preview as `design/indian-y2k-preview.html` and told Viber to match it and reuse its drawings.
- Lesson: settle the design with cheap previews first, then give the builder the exact reference, not a description.
- Update: once Viber built that look, my friend and I found it stereotyped and childish (hand-drawn elephants, dhol player, cartoon jewellery). I threw the uncommitted restyle away. Several more preview rounds also missed, until I named real references (Depop, Pinterest, Tumblr, a video game) and the previews used my real outfit photos. The final direction: a light, royal Mughal palette, a photo-first board with fabric-label tags, and the look builder as a game loadout screen. Second lesson: describing what I don't like wasn't enough; naming examples I do like fixed it.

### 9. Checking the README against the seed caught a demo that would fail
- What happened: Viber's README had all 15 sections and both diagrams rendered, and lint and build passed. But workflow B told the grader to add the green saree to Meera and Rohan's Reception to see the repeat warning.
- How I caught it: I compared every claim in the README with `prisma/seed.ts`. The saree is already in that look, so the grader would get a 409 duplicate instead of the warning. It also said all 11 seed items have photos (only the 6 outfits do).
- Fix: a short prompt rewriting the step to use the Pink paisley set on a new wedding with the same circle, plus the photo count and a duplicate diagram arrow.
- Lesson: docs need testing too; a walkthrough is only right if you follow it against the real data.

### 10. Viber re-ran the seed and my uploaded photos disappeared
- What happened: during the restyle, Viber ran the seed on its own while testing. The seed recreates every item, so the database pointed at photo files only on my laptop, and the five accessory photos I had uploaded through the app were cleared. After a later reseed inside Docker, the seed's photo cleanup deleted those files from the uploads volume.
- How I caught it: after rebuilding Docker, my check script failed on the saree photo, and the photos returned 404.
- Fix: reseeded inside the container, re-linked and later re-uploaded the accessory photos, and added "Don't run the seed" to every prompt after that.
- Lesson: say what the agent must not touch (seed, data), not only what to build.

### 11. Every check passed, but I couldn't edit my own closet
- What happened: after the closet restyle, all 130 API checks passed and the reviewer's automated click test worked. When I used the app myself, I couldn't find how to edit a piece: the Edit and Delete buttons only appeared while hovering over a pin, and clicking the photo did nothing.
- How I caught it: by using the app the way a real user would, not by running scripts.
- Fix: a prompt to always show Edit and Delete on closet pins and to make the photo itself open the edit form.
- Lesson: hover-only controls hide features; a test that clicks a button by its name can't tell you whether a person can see it.

## Full prompt text (evidence)

### Prompt 1
```
I'm starting a new app in this empty folder. Don't write any code yet. First write a plan in docs/PLAN.md, then stop so I can review it.

The app: a wedding season outfit planner. The user goes to several Indian weddings in one season, and each wedding has several events (mehndi, sangeet, wedding, reception). They save their outfits and accessories with photos, pick a look for each event, and get a warning before they repeat a main outfit in front of the same crowd. One user, no login.

Fixed tech stack: Next.js 16 App Router, TypeScript, React, Tailwind CSS v4, Next.js route handlers under app/api for all data access, Prisma 7 (prisma-client generator with @prisma/adapter-pg), PostgreSQL 17, and Docker Compose running the app and the database together. The UI must never talk to the database directly, only through the API routes.

Data model I want:
- Wedding: couple names, city, start date, end date, circle (the crowd, like "college friends" or "dad's side"), notes.
- Event: belongs to one wedding (deleting a wedding deletes its events), name, date, dress code.
- Item: name, category (outfit, jewelry, shoes, bag, dupatta, other), color, cost, photo file name, notes.
- EventItem: links an event to an item. An item can be used at many events, and an event can have many items. The same item can't be added to the same event twice.

Rules:
- An event can have at most one item in the "outfit" category.
- Repeat warning: if an outfit is already on another event in any wedding with the same circle, the API returns a warning instead of saving. It only saves when the request says the user confirmed.
- Accessories never trigger the warning.
- Deleting an item that's used at an event is blocked with a clear 409 message.
- Photos: jpg, png or webp, max 5 MB. Saved to an uploads folder that has its own Docker volume, and served through an API route.

In PLAN.md, include:
1. The Prisma models with primary keys, foreign keys, relations and onDelete choices.
2. Every API route with its method, input, success response and error responses.
3. The pages and main React components.
4. The two main user workflows, step by step.
5. A build order of small steps.

At the end, list anything in my rules that's unclear or risky.
```

### Prompt 2
```
Your last answer got cut off before you wrote anything. Please write docs/PLAN.md now, using the plan from my earlier message plus these decisions. Don't look up docs. Keep the file under about 300 lines.

Decisions:
- Prisma 7 setup: prisma.config.ts reads DATABASE_URL from the environment (via dotenv). The datasource block in schema.prisma has only the provider, no url. The generator is "prisma-client" with output "../lib/generated/prisma". The runtime client is a singleton in lib/prisma.ts using PrismaPg. No src folder.
- IDs are uuid strings. Wedding and event dates use @db.Date. coupleNames is one string, like "Priya and Arjun".
- cost is optional Decimal(10,2) in US dollars.
- Category is an enum: OUTFIT, JEWELRY, SHOES, BAG, DUPATTA, OTHER.
- Circle matching ignores case and extra spaces ("College Friends" matches "college friends ").
- Swapping an outfit: if the event already has an outfit, return 409. The user removes the old one first.
- Changing an item's category while it's on any event: return 409.
- Replacing an item's photo deletes the old file. Deleting an item deletes its photo file.
- The repeat warning compares the same saved item, not items with similar names.
- Validation: write small TypeScript validation functions in lib/validation.ts. No zod.
- All pages are client components that fetch from /api.
- Pages: / (home), /weddings, /weddings/[weddingId], /weddings/[weddingId]/events/[eventId] (the look builder), /closet (item grid with category filter tabs), and /stats (cost per wear, most worn items, never worn items). Add GET /api/stats for the stats page.
- Docker: services "app" and "db" (postgres:17). Named volumes "pgdata" and "uploads". The app runs prisma migrate deploy before starting. Map Postgres to host port 5433, because another project already uses 5432.

After writing the file, reply with a short summary and stop.
```

### Prompt 3
```
The plan looks good. Please update docs/PLAN.md with these changes, then reply with a short list of what you changed and stop. Still no code.

1. Add a "Design" section. The look is early-2000s desktop: pink and purple colors, a pixel font for headings only (VT323 or Silkscreen from next/font/google) with a readable sans-serif font for body text, and boxes styled like old app windows (title bar with small minimize, maximize and close squares). Errors and the repeat warning show as small "Error" window dialogs. No emojis anywhere; use simple SVG icons. Add these components: Window (the reusable box), PixelButton, ErrorDialog (replaces the toast), and DressForm (an SVG dress form shape that shows an item's photo clipped inside it). On /closet, add a browse view above the grid: one large DressForm with left and right arrow buttons to flip through items in the selected category tab.
2. Seed data: commit 4 to 6 sample item photos in prisma/seed-photos/. The seed script copies them into UPLOADS_DIR and sets photoFileName, so a fresh setup shows real images. Seed 2 weddings that share a circle, so the repeat warning can be shown right away.
3. Event: add an optional startTime string ("HH:MM", validated). Sort events by date, then startTime. Validate that an event's date falls between its wedding's start and end dates (400 if not), on create and update. Updating a wedding's dates must not leave existing events outside the new range (400 with a clear message).
4. Wedding form: suggest existing circles as you type (a datalist filled from GET /api/weddings).
5. Stats: count every event an item is assigned to, past or future, and label it "planned wears".
6. Deleting a wedding shows a ConfirmDialog that says how many events will also be deleted.
7. Build order additions: a scripts/api-check.sh that runs curl checks for the main success and error cases (it gets added to as each API step lands), and final steps for the README, a Mermaid system architecture diagram, and a Mermaid ER diagram, both matching the real code.
```

### Prompt 4
```
Build step 1 from docs/PLAN.md: set up the Next.js project. Only this step, nothing from later steps.

- Create a Next.js 16 app in this folder: TypeScript, App Router, Tailwind CSS v4, ESLint, no src folder, import alias "@/*". Package name: wedding-outfit-planner.
- This folder isn't empty (it has docs/ and .git), and create-next-app may refuse to run here. If it does, create the app in a temporary subfolder, move the files up into this folder, then delete the temporary folder. Don't touch docs/PLAN.md or .git.
- Replace the default home page with a simple placeholder: a heading "Wedding Season Outfit Planner" and one line of text. No emojis.
- Make sure .gitignore includes: node_modules, .next, .env, uploads/, and lib/generated/.
- Don't add Prisma, Docker or any API routes yet.

When you're done, run npm run lint and npm run build, then tell me whether both passed and list the files you created.
```

### Prompt 5
```
Build step 2 from docs/PLAN.md, adjusted: add only the PostgreSQL database with Docker Compose for now. The app service and Dockerfile come later, after Prisma is set up, because the app container needs Prisma to run migrations.

- Create docker-compose.yml with one service, "db": image postgres:17, restart unless-stopped, environment POSTGRES_USER, POSTGRES_PASSWORD and POSTGRES_DB read from .env with safe defaults (planner / planner / planner), host port 5433 mapped to container port 5432, a named volume "pgdata" mounted at /var/lib/postgresql/data, and a pg_isready healthcheck.
- Declare the named volumes "pgdata" and "uploads" at the bottom (uploads gets used by the app service later).
- Create .env.example with safe example values and a short comment above each: DATABASE_URL="postgresql://planner:planner@localhost:5433/planner", POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB, and UPLOADS_DIR="./uploads".
- Fix .gitignore: it currently ignores .env* which would also hide .env.example. Keep ignoring .env and other .env files, but add an exception so .env.example is committed.
- Add npm scripts: "db:up" (docker compose up -d db) and "db:down" (docker compose down).
- Don't install Prisma or write any app code yet.

When done, list the files you changed and stop.
```

### Prompt 6
```
Build step 3 from docs/PLAN.md: Prisma, the schema, the first migration and seed data. Seed photos are NOT part of this step; items get photoFileName null for now, and photos get added in the upload step.

- Install prisma, @prisma/client, @prisma/adapter-pg, pg, dotenv, and as dev dependencies tsx and @types/pg. Use Prisma 7.
- prisma.config.ts: load dotenv, schema at prisma/schema.prisma, migrations at prisma/migrations, seed command "tsx prisma/seed.ts", datasource url from env DATABASE_URL.
- prisma/schema.prisma: generator "prisma-client" with output "../lib/generated/prisma", datasource with provider only, and the ItemCategory enum plus the Wedding, Event, Item and EventItem models exactly as in section 2 of docs/PLAN.md (including startTime on Event, the composite id on EventItem, both indexes, and the Cascade and Restrict delete rules).
- Create the first migration named "init" against the database in docker-compose (it's running on localhost:5433, DATABASE_URL is in .env).
- lib/prisma.ts: a singleton PrismaClient using PrismaPg with DATABASE_URL, reused across hot reloads in development.
- prisma/seed.ts: clear the tables first (so running it twice doesn't duplicate data), then create 2 weddings that share the circle "college friends" (different couples, cities and dates in 2026 or 2027), 2 or 3 events each with dates inside their wedding's range and some start times, at least 6 items across several categories with costs, and links so that one outfit is used at both weddings and some accessories are used too. Leave at least one item unused.
- Add npm scripts: "postinstall" (prisma generate), "db:migrate" (prisma migrate deploy), "db:seed" (prisma db seed), "db:studio" (prisma studio).
- Don't write API routes or pages yet.

When done, run the seed once, run npm run lint and npm run build, and tell me the results and the files you changed.
```

### Prompt 7
```
Build steps 4 and 5 from docs/PLAN.md: the shared helpers, the wedding API (routes 1 to 5), and the first version of scripts/api-check.sh. No pages and no other API routes yet.

This Next.js version has breaking changes. Before writing route handlers, read the route handler guide in node_modules/next/dist/docs/ (for example, how dynamic params are passed).

Helpers:
- lib/validation.ts: small functions that return either { ok: true, data } or { ok: false, errors } with a message per field. Start with validateWeddingInput(body, { partial }) for create (all required except notes) and PATCH (only the fields sent). Rules: trim strings; coupleNames, city and circle are required and at most 100 characters; notes at most 1000; dates must be real "YYYY-MM-DD" dates; endDate can't be before startDate. Reject a body that isn't a JSON object.
- lib/circle.ts: normalizeCircle(text) that trims, collapses extra spaces, and lowercases. Used later for the repeat warning.
- lib/dates.ts: helpers to turn "YYYY-MM-DD" into a Date at UTC midnight and back. All API responses send dates as "YYYY-MM-DD" strings, never full timestamps, so the UI never shows the wrong day because of time zones.
- lib/api.ts: the client fetch helper from the plan (parses JSON, throws an error with the API's message on a non-OK response, passes { warning } responses through).

Wedding routes (Prisma only from lib/prisma.ts):
1. GET /api/weddings: list sorted by startDate, each with eventCount.
2. POST /api/weddings: validate, create, return 201.
3. GET /api/weddings/[weddingId]: the wedding with its events sorted by date, then startTime (no startTime last).
4. PATCH /api/weddings/[weddingId]: validate only the sent fields. If the new start or end date would leave existing events outside the range, return 400 with a message that says how many events would be outside.
5. DELETE /api/weddings/[weddingId]: 204, events and their links go with it.
Errors: invalid JSON or input returns 400 { error, fields }; unknown id returns 404 { error }; any unexpected error returns 500 { error: "Something went wrong" } and logs the real error on the server. Never send stack traces to the client.

scripts/api-check.sh:
- Plain bash and curl, no jq. Base URL defaults to http://localhost:3000 and can be overridden with an argument.
- Each check prints PASS or FAIL with a short label and the expected and actual status code. At the end print the totals, and exit with code 1 if anything failed.
- Checks for this step: list weddings 200; create a valid wedding 201; create with a missing city 400; create with endDate before startDate 400; create with a body that isn't JSON 400; get the new wedding 200; get an unknown id 404; patch the city 200; patch endDate before startDate 400; delete the new wedding 204; get it again 404. The script cleans up anything it creates.
- Make it executable.

When done, run npm run lint and npm run build, and tell me the results and the files you created. Don't run the dev server yourself.
```

### Prompt 8
```
I found a bug in the wedding PATCH. Sending {"coupleNames": "   ", "city": ""} to PATCH /api/weddings/[weddingId] returns 200 and saves a wedding with empty couple names and city. On create, the same input is correctly rejected.

Fix it in lib/validation.ts:
- In partial (PATCH) mode, a required field that is sent must still be a non-empty string after trimming. Only fields that are left out of the body are skipped.
- Sending null for coupleNames, city, circle, startDate or endDate should be a 400 too, not silently ignored. notes can still be null.
- Make the error messages friendly for the UI, using labels instead of field names, for example "Couple names are required", "City is required", "End date can't be before the start date".

Then add these checks to scripts/api-check.sh before the delete check: patch coupleNames to "   " returns 400, patch city to "" returns 400, patch circle to null returns 400, and after those, GET the wedding and check that coupleNames still contains "Api Check" (so the bad patches really changed nothing).

Run npm run lint and tell me the files you changed.
```

### Prompt 9
```
Build step 6 from docs/PLAN.md: the event API, routes 6 to 10. Follow the same patterns as the wedding routes (lib/validation.ts, lib/serialize.ts, lib/dates.ts, the same 400/404/500 error format, Prisma only from lib/prisma.ts). No pages yet.

Validation (add validateEventInput to lib/validation.ts, with friendly messages):
- name: required, trimmed, at most 100 characters.
- date: required, a real "YYYY-MM-DD" date, and it must fall between the wedding's start and end dates (inclusive). If not, return 400 with a message that shows the allowed range, like "Date must be between 2026-06-12 and 2026-06-15".
- startTime: optional, "HH:MM" in 24-hour time (00:00 to 23:59). null or "" clears it.
- dressCode: optional, at most 200 characters. null or "" clears it.
- Lesson from the wedding bug: in PATCH mode, a required field that is sent must still be valid and non-empty, and null is rejected for required fields. Only fields left out of the body are skipped.

Routes:
6. GET /api/weddings/[weddingId]/events: the wedding's events sorted with the existing sortEventsByDateTime. 404 if the wedding doesn't exist.
7. POST /api/weddings/[weddingId]/events: validate, create, 201. 404 if the wedding doesn't exist.
8. GET /api/events/[eventId]: { event, wedding: { id, coupleNames, circle, startDate, endDate }, items: [...] } where items are the items linked to this event. Add serializeItem to lib/serialize.ts (cost as a number with 2 decimals, or null). 404 if not found.
9. PATCH /api/events/[eventId]: validate only the sent fields; a new date must still be inside the wedding's range. 404 if not found.
10. DELETE /api/events/[eventId]: 204; its item links go with it, the items stay.

Add to scripts/api-check.sh (it should create its own test wedding and clean up at the end):
- create an event inside the wedding's dates 201
- create with a date outside the range 400
- create with startTime "25:00" 400
- create with a missing name 400
- create on an unknown wedding id 404
- list the wedding's events 200
- get the event 200
- patch startTime to "19:30" 200
- patch the date outside the range 400
- patch name to "   " 400
- patch the wedding's dates so the event would be outside 400 (the wedding rule from the last step)
- delete the event 204, then get it 404
- create another event, delete its wedding, then get that event 404 (cascade check)

Run npm run lint and tell me the files you changed. Don't run the dev server yourself.
```

### Prompt 10
```
Build step 7 from docs/PLAN.md: the item (closet) API, routes 13 to 17. Same patterns as the wedding and event routes. Leave photoFileName out of this step: don't accept it in POST or PATCH yet. The next step adds uploads and the photo file cleanup together.

Validation (add validateItemInput to lib/validation.ts, friendly messages, same PATCH rules as before: a sent required field must be valid and non-empty, null rejected for required fields):
- name: required, at most 100 characters.
- category: required, one of OUTFIT, JEWELRY, SHOES, BAG, DUPATTA, OTHER. Accept any letter case ("outfit" becomes OUTFIT).
- color: optional, at most 50 characters. null or "" clears it.
- cost: optional number, 0 or more, at most 100000, at most 2 decimal places. null clears it. A string like "abc" is a 400.
- notes: optional, at most 1000 characters.

Routes:
13. GET /api/items: sorted by name. Optional query params: category (same accepted values; an unknown category is a 400) and q (case-insensitive search on name). Each item comes back with serializeItem plus usedAt: [{ eventId, eventName, date, weddingId, coupleNames, circle }] sorted by date, and plannedWears (the number of events it's on).
14. POST /api/items: validate, create, 201.
15. GET /api/items/[itemId]: the item with usedAt and plannedWears. 404 if not found.
16. PATCH /api/items/[itemId]: validate the sent fields. If the category changes while the item is on any event, return 409 with a message like "This item is in 2 looks. Remove it from them before changing its category."
17. DELETE /api/items/[itemId]: if the item is on any event, return 409 with a message that names where it's used, like "Worn at Priya & Arjun's Wedding Ceremony and 1 more event. Remove it from those looks first." Otherwise 204. Also catch Prisma's foreign key error (P2003) and return the same kind of 409, as a safety net.

Add to scripts/api-check.sh (clean up anything created):
- create a valid item 201
- create with a missing name 400
- create with category "HAT" 400
- create with a negative cost 400
- create with cost 12.345 400
- create with category "jewelry" in lowercase 201
- list items 200
- list with ?category=OUTFIT 200
- list with ?category=HAT 400
- get the item 200; get an unknown id 404
- patch the color 200; patch name to "   " 400
- delete an unused item 204, then get it 404
- Using the seed data: find "Maroon velvet lehenga" with ?q=maroon. Deleting it returns 409, and changing its category to JEWELRY returns 409. If the seed item isn't found, print SKIP for these checks instead of FAIL.

Run npm run lint and tell me the files you changed. Don't run the dev server yourself.
```

### Prompt 11
```
Build step 8 from docs/PLAN.md: photo upload and serving (routes 18 and 19), plus photoFileName support on items with file cleanup. Seed photos are the next step, not this one. Read the route handler docs in node_modules/next/dist/docs/ if you need to check how to read multipart form data.

lib/uploads.ts:
- UPLOADS_DIR from the environment, defaulting to an "uploads" folder in the project root. Create the folder if it's missing.
- A strict file name check: only names we generate, a uuid plus .jpg, .png or .webp. Anything else (like "../package.json") is rejected.
- deleteUpload(name): removes the file and ignores "file not found".

18. POST /api/uploads (multipart form data, field "file"):
- 400 if the request isn't multipart, the field is missing, or it isn't a file.
- Check the size first: over 5 MB is a 400 "Photo must be 5 MB or smaller".
- Check the real file type by reading the first bytes (the file signature), not just the name or the browser's MIME type. Only JPEG, PNG and WebP pass; anything else is a 400 "Photo must be a JPG, PNG or WebP image".
- Save it as a new uuid name with the right extension. Return 201 { photoFileName }.

19. GET /api/uploads/[fileName]:
- 404 if the name fails the strict check or the file doesn't exist.
- Otherwise return the bytes with the right Content-Type and a long cache header (names never change).

Items:
- POST and PATCH /api/items now accept photoFileName. It must pass the strict check AND the file must exist in UPLOADS_DIR, otherwise 400 "Photo not found. Upload it again." null clears it.
- PATCH: when the photo changes or is cleared, delete the old file, but only after the database update succeeds.
- DELETE: after the item is deleted, delete its photo file. A blocked (409) delete must not touch the file.

scripts/api-check.sh additions (clean up anything created):
- Add a tiny valid PNG at scripts/fixtures/pixel.png and a plain text file at scripts/fixtures/not-an-image.jpg.
- upload pixel.png 201; GET it 200 with Content-Type image/png
- upload not-an-image.jpg 400
- upload a file over 5 MB (make it on the fly in a temp folder) 400
- POST /api/uploads with no file field 400
- GET /api/uploads/..%2Fpackage.json 404; GET an unknown uuid name 404
- create an item with the uploaded photoFileName 201; create one with a made-up photoFileName 400
- upload a second photo, patch the item to use it 200, then the first photo's URL returns 404
- delete the item 204, then the second photo's URL returns 404

Run npm run lint and tell me the files you changed. Don't run the dev server yourself.
```

### Prompt 12
```
Every route now returns 500, even /api/weddings. The dev server shows: "Route segment config "runtime" is not compatible with nextConfig.cacheComponents. Please remove it." It's the line export const runtime = "nodejs" in app/api/uploads/route.ts and app/api/uploads/[fileName]/route.ts.

Remove that line from both files. Route handlers already run on Node.js by default, so nothing else needs to change. Don't change next.config.ts.

From now on, run npm run build as well as npm run lint before you report back, because lint didn't catch this. Tell me whether both pass.
```

### Prompt 13
```
Update prisma/seed.ts to use the real photos in prisma/seed-photos/ (6 JPGs of my own outfits). Keep the 2 weddings and 6 events as they are.

Items (replace the current item list):
- OUTFIT with photos: "Teal bandhani kurta set" (teal-kurta-set.jpg, $85), "Green silk saree" (green-silk-saree.jpg, $180), "Plum printed kurta set" (plum-kurta-set.jpg, $60), "Pink paisley co-ord set" (pink-paisley-set.jpg, $70), "Magenta gota kurta" (magenta-kurta.jpg, $55), "Blue block-print halter top" (blue-print-top.jpg, $35). Give each a sensible color.
- Accessories with no photo: keep Kundan jhumkas, Gold embellished juttis, Pink potli bag, Mirror-work dupatta, and Champagne satin heels with their current costs.

Photos:
- For each item with a photo, copy the file from prisma/seed-photos/ into UPLOADS_DIR under a new uuid name with the .jpg extension, so it passes the strict name check in lib/uploads.ts. Set photoFileName to that new name. Import from ../lib/uploads (relative path) so it works under tsx.
- Before clearing the tables, read the photoFileName of every existing item and delete those files with deleteUpload, so running the seed again doesn't leave old copies in the uploads folder.
- Never modify or delete the files in prisma/seed-photos/.

Links (at most one OUTFIT per event, the API rule):
- Green silk saree is the outfit at Priya & Arjun's Wedding Ceremony AND Meera & Rohan's Reception (same "college friends" circle, for the repeat warning demo).
- Mehndi: Blue block-print halter top, Gold embellished juttis, Mirror-work dupatta.
- Priya & Arjun's Sangeet: Pink paisley co-ord set, Kundan jhumkas.
- Haldi: Magenta gota kurta, Gold embellished juttis.
- Meera & Rohan's Sangeet: Teal bandhani kurta set.
- Reception also gets Kundan jhumkas and Pink potli bag.
- Leave Plum printed kurta set and Champagne satin heels unused.

scripts/api-check.sh: the in-use checks look for "maroon", which no longer exists. Change them to find "Green silk saree" with ?q=saree. Also add one check: the saree's photo URL (/api/uploads/<its photoFileName>) returns 200 with Content-Type image/jpeg.

Run the seed twice, then npm run lint and npm run build, and tell me the results.
```

### Prompt 14
```
One check fails: "seeded saree photo serves 200 as image/jpeg" gets 308. The app is fine; opening the saree's photo URL directly returns 200 image/jpeg. The bug is in scripts/api-check.sh: extract_photo_name runs after the DELETE and PATCH checks, so it reads the PATCH 409 error body instead of the ?q=saree response, gets an empty name, and requests /api/uploads/ with no file name.

Fix: save the saree's photoFileName into a variable right after the ?q=saree request, next to where SEED_ITEM_ID is saved, and use that variable in the photo check. Also make the photo check FAIL with a clear label if the saved name is empty, instead of requesting an empty URL.

Only change scripts/api-check.sh. Run npm run lint and tell me when it's done.
```

### Prompt 15
```
Next task: build the look builder API (routes 11 and 12 in docs/PLAN.md). Follow the plan and the patterns already used in the other routes (lib/validation.ts style, lib/api error format, lib/circle.ts normalizeCircle, serialize helpers). Don't change other routes.

Route 11: POST /api/events/[eventId]/items
Body: { itemId: string, confirm?: boolean }
Check in this exact order:
1. Invalid JSON, missing/blank itemId, or confirm that is not a boolean -> 400 { error, fields }. Unknown event or unknown item -> 404 { error } with a friendly message.
2. Item already in this event's look -> 409 "This item is already in this look." Pre-check it, and also catch Prisma P2002 as a safety net.
3. Item is OUTFIT and the event already has an OUTFIT item -> 409 "This event already has an outfit (NAME). Remove it first." No swapping.
4. Repeat check, ONLY for OUTFIT items: find links for the same itemId on OTHER events whose wedding circle matches this event's wedding circle after normalizeCircle. If any exist and confirm is not true -> 200 { warning: true, message, conflicts: [{ eventId, eventName, date (YYYY-MM-DD), coupleNames, circle }] } and save NOTHING. The message should be friendly, like "You already wore this at Priya & Arjun's Wedding Ceremony with the same circle."
5. Otherwise (no conflicts, accessory, or confirm: true) save and return 201 { eventItem } including the item (serialized, cost as number).
Accessories (any non-OUTFIT category) never warn.

Route 12: DELETE /api/events/[eventId]/items/[itemId]
Returns 204 if the link was removed, 404 { error } if the event, item, or link doesn't exist.

Unexpected errors: 500 { error: "Something went wrong" } and log the real error on the server, same as the other routes.

Then add checks to scripts/api-check.sh (keep its PASS/FAIL/SKIP style and clean up everything it creates). Use the seed data:
- Create a test wedding with circle "  College   FRIENDS " and one event. Add the Green silk saree -> expect 200 with warning true. Then GET the event and confirm it has no items (nothing saved).
- Same request with confirm: true -> 201.
- Same request again -> 409 duplicate.
- Add the Plum printed kurta set to that same event -> 409 outfit slot taken.
- Add Kundan jhumkas (already used in that circle) -> 201, no warning.
- Create a second test wedding with a different circle ("work friends") and an event. Add the Green silk saree -> 201, no warning.
- DELETE a link -> 204, DELETE it again -> 404.
- Unknown event -> 404, unknown item -> 404, missing itemId -> 400, confirm: "yes" -> 400.
- Delete the test weddings at the end (cascade removes their links).

When done, run npm run lint, npm run build, and bash scripts/api-check.sh, and show me the results. Don't commit.
```

### Prompt 16
```
Next task: build route 20, GET /api/stats, as described in docs/PLAN.md. Follow the patterns in the other routes and lib/serialize.ts. Don't change other routes.

Response: 200 { costPerWear, mostWorn, neverWorn }
- "plannedWears" = number of events an item is linked to (past and future both count). Count with one grouped query on EventItem (groupBy itemId or _count), not one query per item.
- Each entry in every list has: id, name, category, color, cost (number or null), photoFileName, plannedWears.
- costPerWear: items with a cost AND at least 1 planned wear. Add costPerWear = cost / plannedWears, rounded to 2 decimals, as a number. Sort lowest cost per wear first, then by name.
- mostWorn: items with at least 1 planned wear, sorted by plannedWears (highest first), then by name. Limit to the top 5.
- neverWorn: items with 0 planned wears, sorted by name. Include items with no cost.
- If there are no items, return three empty arrays (not an error).
- Unexpected errors: 500 { error: "Something went wrong" } and log the real error, same as other routes.

This route reads no request data, so make sure it is NOT prerendered at build time. After npm run build, /api/stats must show as dynamic (ƒ) in the route list, like the other API routes, so the stats are always fresh.

Add checks to scripts/api-check.sh (keep its style, clean up what it creates). Using the seed data:
- GET /api/stats -> 200.
- Green silk saree has plannedWears 2 and costPerWear 90 in costPerWear.
- Plum printed kurta set and Champagne satin heels are in neverWorn.
- Green silk saree is NOT in neverWorn.
- Create a temporary item with no cost -> it appears in neverWorn and not in costPerWear. Delete it at the end.
- Add that temporary item to a seed event, GET stats again -> it now appears in mostWorn or has plannedWears 1, and is no longer in neverWorn. Remove the link before deleting the item.
Use grep on the JSON like the other checks. If a check needs to look inside one list, cut the body into the costPerWear / mostWorn / neverWorn parts first so the check doesn't match the wrong list.

When done, run npm run lint, npm run build, and bash scripts/api-check.sh, and show me the results. Don't commit.
```

### Prompt 17
```
Next task: run the whole app in Docker Compose (build step 17 groundwork in docs/PLAN.md). Add a Dockerfile, a .dockerignore, and an "app" service in docker-compose.yml. Keep the existing "db" service as it is. Don't change any app code.

Dockerfile (node:24-alpine):
- WORKDIR /app. Copy package.json, package-lock.json, prisma.config.ts and the prisma folder first, then npm ci (postinstall runs prisma generate). Prisma's config needs DATABASE_URL even to generate, so use a build ARG/ENV with a placeholder like postgresql://placeholder:placeholder@localhost:5432/placeholder and add a comment that it's not a real secret.
- Then copy the rest and run npm run build.
- EXPOSE 3000. CMD runs npx prisma migrate deploy, then npm start.
- Do NOT run the seed in the Dockerfile or on start. The seed wipes all data, so it must only run when I ask for it.

.dockerignore: node_modules, .next, lib/generated, .git, .env and .env.* (but keep .env.example), /uploads (my local photos must not go into the image), tsconfig.tsbuildinfo, .DS_Store. Do NOT ignore prisma/seed-photos; the seed needs them.

docker-compose.yml "app" service:
- build from ., pass the same placeholder DATABASE_URL as a build arg.
- ports "3000:3000".
- environment: DATABASE_URL pointing at db:5432 (internal port, not 5433) using the same POSTGRES_USER/POSTGRES_PASSWORD/POSTGRES_DB defaults as the db service; UPLOADS_DIR=/app/uploads.
- volumes: the named volume "uploads" mounted at /app/uploads (it's already declared at the bottom).
- depends_on db with condition: service_healthy. restart: unless-stopped.

Also add a short comment to .env.example saying that inside Docker, DATABASE_URL and UPLOADS_DIR are set by docker-compose.yml, and the values in this file are for running npm run dev on the host.

Then test it (docker may be at ~/.docker/bin/docker if it's not on PATH):
1. docker compose up --build -d, and wait until the app answers on http://localhost:3000/api/weddings.
2. Seed inside the container: docker compose exec app npx prisma db seed.
3. bash scripts/api-check.sh against http://localhost:3000. All checks must pass.
4. Persistence check: docker compose down (NEVER use -v), then docker compose up -d. GET /api/weddings still shows the seed weddings, and the Green silk saree's photo URL still returns 200 image/jpeg.

Show me the results of each step. Don't commit. Leave the containers running.
```

### Prompt 18
```
Next task: build the app shell and the shared early-2000s components (build step 11 in docs/PLAN.md, plus the components from sections 4 and 5). No wedding, closet, look builder or stats pages yet; those come next. Don't change any API routes or lib files except where noted.

Look and feel (follow section 5 of docs/PLAN.md):
- Early-2000s desktop look, pink and purple. Put the palette and font variables in app/globals.css @theme so I can tweak them in one place: a soft pink page background, pink and lavender window fills, a deeper purple for title bars and borders, white text on title bars, dark plum body text. Remove the default dark mode and the Geist fonts.
- Headings, title bars and buttons in VT323 via next/font/google. Body text in a plain readable sans-serif (system stack). Keep body text at least 16px so it stays readable.
- No emojis anywhere. Icons are small inline SVG components in components/icons.tsx (hanger, ring, heel, bag, scarf, tag, plus close, arrow-left, arrow-right).
- Must look fine at phone width (375px): no sideways scrolling, nav wraps or stacks.

Components in components/:
- Window: title bar (title in the pixel font, three small square buttons on the right) and a beveled outset border. Props: title, children, optional onClose (the close square calls it; without onClose the squares are just decoration and aria-hidden), optional className.
- PixelButton: thick border, hard offset shadow, shifts down-right when pressed, visible focus ring, disabled style. Variants: primary (purple) and secondary (pink). Passes through normal button props.
- ErrorDialog: a centered modal Window titled "Error" (or a custom title) with a message, optional list of details, and buttons passed in as children (default: one "OK" button). Dims the page behind it, closes on Escape, focuses its first button when it opens, role="alertdialog" with aria-labelledby and aria-describedby.
- ConfirmDialog: built on the same modal, with a message plus Confirm and Cancel buttons and a "busy" state that disables both while a request runs.
- EmptyState: icon, short message, optional action button.
- CategoryBadge: small pill showing the category in friendly words (Outfit, Jewelry, Shoes, Bag, Dupatta, Other) with its icon.
- NavBar: app name "Wedding Season" in the pixel font plus links to Home, Weddings, Closet, Stats. Highlight the current page and set aria-current="page" on it.

app/layout.tsx: NavBar at the top, main content in a centered container.

Home page (app/page.tsx), a client component that fetches with lib/api.ts apiFetch:
- "Upcoming weddings" Window: weddings whose endDate is today or later, sorted by startDate, showing couple names, city, dates and event count. If none, an EmptyState with a link to /weddings.
- "Season at a glance" Window: number of weddings, number of events (sum of eventCount), number of closet items, and how many items were never worn (from /api/stats).
- Quick link buttons to Add a wedding (/weddings) and Add to closet (/closet).
- A loading state while fetching. If a request fails, show the ErrorDialog with the message from ApiError.

Next.js 16 with cacheComponents is on in this project: read the relevant guide in node_modules/next/dist/docs/ before using usePathname, useSearchParams or anything that might need a Suspense boundary, and don't add export const runtime or dynamic.

When done, run npm run lint and npm run build. Both must pass. Then make sure http://localhost:3000 loads with the seed data (the dev server is already running). Show me the results. Don't commit.
```

### Prompt 19
```
I don't like the current look, it's too dark purple and flat. Restyle the app shell and shared components to a brighter "bubblegum sticker" early-2000s look. Change ONLY styling (globals.css tokens, Tailwind classes, the icons file if needed). Don't change any behavior, props, data fetching, accessibility attributes, or API code.

Palette (replace the tokens in app/globals.css @theme, keep them in one place):
- page background: #FFD6EC (bubblegum pink)
- card/window fill: #FFFFFF, inner panels: #FFF0F8
- hot pink accent: #FF2E93 (for headings, logo, highlights)
- hot pink for button fills with white text: a darker hot pink like #D4117A. Check the contrast: white text on it must be at least 4.5:1, darken it if not.
- lilac: #E0B3FF, soft pink: #FFB3DA, pink border for inner panels: #FF8CC6
- lilac shadow: #C77DFF
- outline and body text: deep plum #5A0F3C. Secondary text: #B0136A.
Remove the old grape/lavender tokens and the bevel classes.

Shapes:
- Window: white card, 3px solid plum border, 16px rounded corners, hard offset shadow 4px 4px 0 lilac shadow (no blur). Title is a hot pink VT323 heading inside the card (no dark title bar). Replace the three square buttons with three small round dots (hot pink, lilac, white with plum outline). When onClose is set, the close control is a small round plum-outlined button with the close icon and keeps its aria-label.
- Inner panels (like the wedding row and the stat tiles): rounded 10-12px, 2px border, pastel fills. Alternate stat tiles between lilac and soft pink.
- PixelButton: pill shape (fully rounded), 2px plum border, hard 3px 3px 0 plum shadow that disappears and shifts the button down-right when pressed. primary = dark hot pink fill with white text, secondary = lilac fill with plum text. Keep a clear focus ring (for example a 3px lilac outline with offset).
- NavBar: logo "wedding season" in Silkscreen, hot pink, centered on desktop. Nav links are pills like the buttons; the current page is the hot pink pill, the others lilac. Must still wrap nicely at 375px.
- ErrorDialog: keep it looking like a little pop-up window: a hot pink title bar with white "Error" text in VT323 and a plum border, white body, rounded corners. Dim the page behind it with a soft plum overlay.
- CategoryBadge: pastel pill per category (each category its own pastel), plum text, icon on the left.
- EmptyState: centered, icon in a lilac circle.

Fonts: headings VT323 (bigger than now, about 26-28px for window titles), logo and buttons Silkscreen via next/font/google, body text stays the plain system sans-serif at 16px.

Sparkles: add a few small decorative four-point star sparkles (inline SVG, white and lilac) on the page background, for example as a CSS background image on body or a few absolutely positioned aria-hidden SVGs in the layout. Keep them subtle, behind content, and not over text. No emojis.

When done, run npm run lint and npm run build (both must pass) and make sure http://localhost:3000 still loads with the seed data. Show me the results. Don't commit.
```

### Prompt 20
```
Next task: build the weddings pages (build step 12 in docs/PLAN.md, workflow B steps 1-2 and 6). Use the existing components (Window, PixelButton, ErrorDialog, ConfirmDialog, EmptyState, CategoryBadge, icons) and the bubblegum styles in globals.css. Fetch with lib/api.ts apiFetch. Pages are client components. The look builder page is NOT part of this task.

1. Small API change first: GET /api/weddings/[weddingId] should also return each event's look, so the wedding page can show wedding + events + items together. Add events[].items: [{ id, name, category, photoFileName }] with the OUTFIT item first, then accessories by name. Use one Prisma query with include, not one query per event. Keep all existing fields the same. Add a check to scripts/api-check.sh: the seed Priya & Arjun wedding returns "Green silk saree" inside its events.

2. /weddings page:
- "Your weddings" Window listing WeddingCards sorted by startDate: couple names, city, dates, circle, event count. Each card links to its wedding page. Weddings whose endDate is before today go in a separate "Past weddings" section below, slightly faded.
- "Add wedding" button opens WeddingForm in a modal.
- Each card has Edit (opens WeddingForm filled in) and Delete. Delete opens ConfirmDialog: "Delete Priya & Arjun's wedding? This also deletes its 3 events and their looks." Use the real count.
- EmptyState when there are no weddings, with an Add wedding button.

3. WeddingForm (components/WeddingForm.tsx), a modal used for add and edit:
- Fields: couple names, city, circle, start date, end date (type="date"), notes. Every input has a visible label.
- Circle has an HTML datalist with the existing circles from GET /api/weddings (no duplicates), so I can pick "college friends" again instead of typing a new one. Hint under it: "Who will see you there? The repeat warning uses this."
- Check fields on the client with the functions in lib/validation.ts before sending. Show each error under its field in plum/rose text, linked with aria-describedby, and mark the field aria-invalid.
- If the server returns 400 with fields, show those under the fields too. Any other error goes in the ErrorDialog with the server message. For example, editing dates so events fall outside them returns a 400; show that message.
- Disable the save button and show "Saving..." while the request runs. Close and refresh the list on success.

4. /weddings/[weddingId] page (use useParams):
- Wedding info Window: couple names, city, dates, circle, notes, with Edit and Delete (same confirm as above; after delete go back to /weddings).
- "Events" Window: EventCards sorted by date then start time. Each card shows the name, date, start time if set, dress code if set, and its look: the outfit name with its CategoryBadge, or "No outfit yet" in secondary text, plus accessory names as small CategoryBadges. Each card has a "Plan look" link to /weddings/[weddingId]/events/[eventId] (that page comes next, a 404 for now is fine), plus Edit and Delete (ConfirmDialog: "Delete the Mehndi? Its look will be removed too. Your closet items stay.").
- "Add event" button opens EventForm.
- If the wedding doesn't exist (404), show an EmptyState "We couldn't find that wedding" with a link back to /weddings, not a crash.
- Loading state while fetching.

5. EventForm (components/EventForm.tsx), a modal for add and edit: name, date (type="date" with min and max set to the wedding's dates), optional start time (type="time"), optional dress code. Same validation, error display and saving behavior as WeddingForm. Use lib/validation.ts with the wedding's date range.

Keep everything usable at 375px wide and by keyboard. No emojis.

When done, run npm run lint, npm run build and bash scripts/api-check.sh (the dev server is running). All must pass. Then try it in the browser yourself: add a wedding, add an event to it, edit it, try saving an empty name to see the error, then delete it. Show me the results. Don't commit.
```

### Prompt 21
```
The weddings pages work, but I tested them and found problems. Fix these, nothing else:

1. Modals on small screens: at 375x667 the Add wedding form is taller than the screen, its top and bottom are cut off, and you can't scroll to Save. In DialogModal, make the overlay scroll when the dialog is taller than the viewport (for example the overlay is overflow-y-auto and the dialog has my-auto with a max height that scrolls its body), so the title bar and buttons are always reachable. Check it at 375x667 with all field errors showing.

2. Empty date message: submitting the form with an empty start or end date says "Start date must be a real date in YYYY-MM-DD format". An empty or blank string should say "Start date is required" (same for every date field, on client and server, since they share lib/validation.ts). Keep the "real date" message for text that isn't a valid date. Make sure scripts/api-check.sh still passes.

3. Focus after a failed save: when client or server validation fails, move focus to the first field that has an error (in form order).

4. Dialog keyboard behavior (DialogModal, used by all dialogs):
- When a form dialog opens, focus its first input, not the close button. Alert dialogs (ErrorDialog, ConfirmDialog) keep focusing their first button.
- Trap Tab and Shift+Tab inside the open dialog.
- When a dialog closes, put focus back on the element that opened it.
- When an ErrorDialog is open on top of a form dialog, Escape closes only the top one (the ErrorDialog), never both. Only the topmost dialog reacts to Escape.
- Make the page behind an open dialog inert (for example the inert attribute on the main content, or aria-hidden plus the focus trap) so screen readers and Tab don't reach it.

5. Show event start times in a friendly 12-hour format on cards ("4:00 PM" instead of "16:00"). Keep storing and sending HH:MM.

When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Show me the results. Don't commit.
```

### Prompt 22
```
Next task: build the closet page (build step 13 in docs/PLAN.md, workflow A). Use the existing components (Window, PixelButton, DialogModal, ErrorDialog, ConfirmDialog, EmptyState, CategoryBadge, Field, icons) and the bubblegum styles. Fetch with lib/api.ts apiFetch. Don't change any API routes.

1. DressForm (components/DressForm.tsx): an SVG dress form (headless mannequin torso on a stand: a neck knob on top, a curved torso with a waist that flares to a skirt shape, a thin pole and a round base). The item's photo is clipped inside the torso shape with an SVG clipPath and <image href="/api/uploads/<photoFileName>" preserveAspectRatio="xMidYMid slice">. Use useId for the clipPath id so several dress forms on one page don't clash. Plum outline, lilac stand. With no photo, fill the torso with a soft pastel and show the category icon in the middle. Props: photoFileName (string or null), category, name, size ("large" or "small"). role="img" with aria-label like "Green silk saree on a dress form". If the image fails to load, fall back to the no-photo look.

2. /closet page:
- Category tabs at the top: All, Outfit, Jewelry, Shoes, Bag, Dupatta, Other. Use a real tablist (role="tablist", role="tab", aria-selected, arrow keys move between tabs). The selected tab filters both the browse view and the grid.
- "Browse" Window: one large DressForm for the current item, with round arrow buttons on each side (aria-label "Previous item" / "Next item") that wrap around, plus a "3 of 6" counter. Left and right arrow keys also work when the browse area is focused. Under it: the item name in VT323, CategoryBadge, color, cost ($85), and where it's worn: "Worn at Priya & Arjun's Wedding Ceremony (Jun 14, 2026)" for each entry in usedAt, or "Never worn" in secondary text. Put the name and counter in an aria-live="polite" region so screen readers hear the change. Edit and Delete buttons for the current item.
- "Your closet" Window below: a responsive grid of ItemCards (components/ItemCard.tsx): small DressForm, name, CategoryBadge, cost if set, and "Worn 2 times" / "Never worn". Clicking a card shows that item in the browse view and scrolls it into view.
- "Add item" button opens ItemForm.
- EmptyState when the closet is empty (with an Add item button), and a different one when a tab has no items ("No shoes yet").
- Loading state while fetching.

3. ItemForm (components/ItemForm.tsx), a modal for add and edit:
- Fields: name, category (select), color, cost (number input, step 0.01, min 0), notes, photo. Visible labels on all.
- Send cost as a number, or null when the box is empty. Never send it as a string.
- Validate on the client with validateItemInput in lib/validation.ts, then show server 400 field errors the same way as WeddingForm, and move focus to the first error.
- When editing an item that is used at any event, disable the category select and show a hint: "Used at 2 events. Remove it from those looks to change its category." The server still enforces this; if it returns a 409, show the message in the ErrorDialog.
- Save is disabled while a photo is uploading or the form is saving.

4. PhotoUploader (components/PhotoUploader.tsx), inside ItemForm:
- A file input (accept image/jpeg, image/png, image/webp) with a visible label, styled as a PixelButton "Choose photo".
- Check type and size (5 MB) on the client first, and show a clear error under it if wrong. Then POST it to /api/uploads as FormData with the field "file", show "Uploading..." while it runs, and use the returned photoFileName. Show server errors (for example "not a real image") under the field.
- Preview the chosen photo inside a small DressForm. A "Remove photo" button sets photoFileName to null.
- Tip under it: "Photos of the outfit from the front look best."

5. Delete: ConfirmDialog "Delete the Green silk saree from your closet?". If the API returns 409 (the item is worn at events), close the confirm and show the server message in the ErrorDialog. After a successful delete, refresh and move the browse view to a neighboring item.

Everything must work at 375px wide and by keyboard. No emojis.

When done, run npm run lint, npm run build and bash scripts/api-check.sh (the dev server is running). All must pass. Then try it in the browser: browse with the arrows, switch tabs, add an item with a photo, edit its cost, try a file that's too big or not an image, try deleting the Green silk saree (should be blocked), then delete your test item. Show me the results. Don't commit.
```

### Prompt 23
```
I tested the closet. The photos look bad clipped inside the dress form: my photos are full-length with a room behind me, so the torso shape cuts off the sleeves and the bottom of every outfit. Replace the photo display with a "trading card" style. Only change the closet display components; don't change any API code or the closet page's behavior (tabs, arrows, forms, delete).

1. New component components/ItemTradingCard.tsx, like a collectible card:
- Outer card: filled with the item's category pastel (the --color-cat-* tokens), 3px plum border, 14px rounded corners, hard 4px 4px 0 lilac shadow.
- Top strip: a small white rounded pill with the category name in Silkscreen on the left (with its category icon) and two small sparkle SVGs on the right.
- Photo window: a white-bordered rounded frame with a 3:4 aspect ratio showing the photo with a normal <img src="/api/uploads/<photoFileName>"> using object-fit: cover and object-position: center, so the whole outfit shows. alt text is the item name. loading="lazy" for the small size.
- If there's no photo, or the image fails to load, show the existing DressForm (no photo, pastel torso with the category icon) centered inside that same frame instead. So the dress form stays as the placeholder.
- Bottom panel: a pale pink rounded box with the item name in VT323 and one line with the cost ("$70", or nothing if no cost) on the left and wears ("Worn 2x" or "Never worn") on the right.
- Props: name, category, photoFileName, cost, plannedWears (or usedAt count), size ("large" or "small"). Large is about 260px wide for the browse view; small fills the grid cell. Text must stay readable at both sizes (nothing under 12px).

2. Use it everywhere the dress form showed a photo:
- The browse view on /closet: the large card replaces the large DressForm, between the arrow buttons. Keep the details under it (where it's worn, color, Edit and Delete).
- ItemCard in the grid: use the small trading card as the whole card (it's still a button that selects the item for the browse view, with the same accessible name).
- PhotoUploader preview: a small trading card with the current form values.

3. DressForm: keep it, but it's now only the no-photo placeholder. Remove the photo/clipPath code from it so it's simpler.

4. On a phone (375px wide), the browse card plus the two arrow buttons must fit without sideways scrolling; make the card shrink if needed. The grid should be 2 cards per row on a phone and more on desktop.

When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Show me the results. Don't commit.
```

### Prompt 24
```
More closet fixes from testing. Only change the closet display components and the closet page; no API changes.

1. Item names are cut off on the trading cards. Remove the truncate/ellipsis and let the name wrap onto as many lines as it needs (break long words if needed). The card should grow taller to fit; in the grid, cards in the same row should still line up (same height per row, name area stretches). Check the longest seed names ("Blue block-print halter top", "Gold embellished juttis") at 375px wide.

2. Remove the cost from the trading card (no "$" anywhere on the card). Keep the cost field in ItemForm and in the data, because the stats page uses it for cost per wear.

3. Show the events (functions) an item is worn at, not just a count:
- On the trading card, replace "Worn 2x" with up to 2 small event pills using the first name from the couple names plus the event name, like "Meera's Reception" and "Priya's Wedding Ceremony", sorted by date. If there are more, add a "+1 more" pill. If none, show "Never worn". Pills wrap onto new lines instead of being cut off.
- In the browse view details, group by wedding: the couple names as a small heading ("Meera & Rohan"), then each event under it with its date ("Reception, Jan 24, 2027"). Weddings sorted by date. Keep "Never worn" when there are none.
- First name = the text before " & " or " and " in coupleNames, trimmed; if there's no separator, use the full couple names.

When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Show me the results. Don't commit.
```

### Prompt 25

```
Restyle the whole app to a new look: an elegant Indian wedding card ("shaadi card") with a Y2K shine. This is a restyle only. Don't change any API route, data, validation, workflow, dialog behavior, focus handling or tests.

The approved design is in `design/indian-y2k-preview.html`. Open it and match it closely. It uses sample data only. Its SVG drawings (rangoli, toran, jhumka, elephants, dhol player, mehendi cones, latkans, vines, floor border, petals) are my own design, so copy their shapes and gradients into React components. Don't use outside images, GIFs, icon packs or new npm packages.

1. Colors (globals.css @theme). Replace the bubblegum tokens with these and update every component that used the old ones:
   - page ivory #FBF6EC, card ivory #FFFDF7, ink #2A1420, muted text #6B5A4A
   - rani #A3124F, rani-deep #6E0B33, rani-light #F0629F
   - emerald #0F5C45, peacock blue #1B3A7A, marigold #F2A516
   - gold #C9A227, gold-dark #8A6A12, gold-light #F6DC86, cream text on rani #FBEFD0
   - category colors (soft tints that fit): outfit #F7D9E6, jewelry #F6E7B5, shoes #F5DCC8, bag #FBEFC4, dupatta #CFEBDD, other #D6E0F5
   Body text must pass WCAG AA contrast.

2. Fonts (next/font/google). Add Cormorant Garamond (weights 500 and 600, normal and italic) as `font-serif` for headings and titles. Keep VT323 as `font-pixel` for small labels only. Remove Silkscreen and every `font-display` use.

3. Header = the invitation card (NavBar). Shown on every page, as in the reference:
   - an arched card with a gold foil frame, a rani pink radial background, a faint gold butti pattern, and two gold arch lines (one solid, one dashed)
   - paisley corners, a small lotus crest, a gold divider, the kicker "wedding season" in VT323 with two twinkling sparkles, then "Plan every look" in gold-gradient serif text (a link home, not an h1) and the italic line "Your outfits for every function, all in one place"
   - nav pills inside it. The current page is a gold gel pill with rani text and keeps aria-current. The others are cream text on dark rani.
   - three latkans (tassels) swinging under the card
   - two decorated elephants beside the card, facing it, with gently swinging trunks. Show them only at lg width and up.
   - no diyas

4. Background and decorations. Put these in `components/decor/`, rendered once in layout.tsx. All are aria-hidden with pointer-events none.
   - Rangoli: the large mandala from the reference, built with JS loops or a fixed SVG, covering the whole screen, `position: fixed`, opacity 0.17, still (no spinning), behind everything
   - Double page border: a gold line plus a dashed emerald line inside it, fixed
   - Marigold toran across the top of the page with mango leaves, where the hanging strands sway
   - Jhumka hanging at the top left, swinging
   - Flower vines down both sides. Hide them below md.
   - Mehendi cones in the brass katori, fixed at bottom left. The dhol player, fixed at bottom right, with sticks moving and a small bob. The marigold floor border between them. Show these at md and up, smaller at md. Add bottom padding to main so they never cover content or buttons.
   - Falling petals (about 14, pink, marigold and yellow), slow and soft. I like these a lot, keep them.

5. Shared components:
   - Window: ivory body (0.95 opacity), a 1px gold border, a gold chrome title bar (gradient as in the reference) with a small rani paisley flourish before the serif title, and three glossy gem dots (rani, emerald, blue) on the right. A close button, if there is one, stays a real button with its label.
   - PixelButton: primary is a glossy rani gel pill (gradient, top shine, soft shadow). Secondary is a cream gel with a gold border. Danger is a deep red gel. Keep the visible focus ring (rani or gold, 2px offset).
   - Inputs, selects and textareas: ivory background, gold border, rani focus ring. Error text in rani-deep.
   - Dialogs: ivory window style, overlay rgba(42,20,32,.55).
   - Stat tiles, cards and empty states: cream-to-gold gradient tiles with a gold border, numbers in serif.
   - ItemTradingCard: gold foil frame (gradient) around the ivory card, serif name that still wraps, and category colors from step 1. Keep its layout and the event pills, restyled in emerald and gold.
   - CategoryBadge, WeddingCard and EventCard: the same new colors.

6. Motion: CSS keyframes only. Inside `@media (prefers-reduced-motion: reduce)`, stop every animation and hide the falling petals.

7. Sizes: check 375px, 768px and 1280px widths. Nothing may overlap a control, the header card must fit at 375px, and the page must not scroll sideways.

8. Keep `design/indian-y2k-preview.html` in the repo as the design reference. No emojis anywhere.

When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Show me the results and list the files you changed. Don't commit.
```

### Prompt 26

```
Fix 3 layout problems in the restyle. Keep everything else the same. This is still style only.

1. The toran and the jhumka are `position: fixed`, so when I scroll they stay on top of the page and cover the top of the content (z-30 and z-20 are above main). Make them `absolute`, at the top of the page, so they scroll away with the header.

2. The floor scene covers content while scrolling. The floor border is fixed across the whole bottom at md and up, and at md widths (768 to 1023px) main fills the full width, so the dhol player, the mehendi bowl and the flower vines sit on top of cards and buttons. Fix it like this:
   - Floor border, mehendi bowl and dhol player: not fixed. Put them at the very bottom of the page (absolute, bottom of body), inside the extra bottom padding main already has, so they show when I reach the end and never cover content.
   - Flower vines: show only at lg and up, where there is empty space beside main. Hide them below lg.

3. Input, select and textarea borders use gold #C9A227 on ivory, which is under 3:1 contrast for a field edge. Use gold-dark #8A6A12 for the normal border, and keep rani for errors and focus.

When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Show me the results. Don't commit.
```

### Prompt 27

```
Build step 15: the look builder page at `/weddings/[weddingId]/events/[eventId]` (workflow B steps 3-4). EventCard already links here. Use the API routes that exist: GET /api/events/[eventId], GET /api/items (each item has usedAt with eventId, eventName, date, coupleNames and circle), POST /api/events/[eventId]/items and DELETE /api/events/[eventId]/items/[itemId]. Don't change any API route.

Work on behavior first. Style it with the existing components and tokens for now. A full visual pass comes later, so don't restyle other pages.

1. Header: a back link to the wedding ("Back to Meera & Rohan"), the event name as the h1, then couple names, the date (prettyDate) and the start time in 12-hour format if set, and the dress code if set.

2. The look, shown like a game loadout:
   - Left: the current outfit, large (its photo, or the DressForm placeholder if it has no photo, with its name). If there's no outfit yet, show "No outfit yet" and a button that selects the Outfit slot.
   - Right: one slot per category in this order: Outfit, Jewelry, Shoes, Bag, Dupatta, Other. Each slot is a button (aria-pressed when selected) showing the items in this look for that category. The outfit slot holds at most one item; the other slots can hold several. Each item in a slot has a "Remove" button that calls DELETE, then refreshes the look.
   - A small summary: pieces in this look, first wears (items with no other event in usedAt), and repeats in this crowd (items whose usedAt has another event where the circle matches this wedding's circle after trim + lowercase).

3. Item picker under the slots, titled "Pick from your closet: shoes" (or whichever slot is selected; Outfit is selected first):
   - closet items of that category, each with its photo (or the placeholder), name, and where it's worn ("Never worn" or "Worn at Meera's Haldi, Priya's Sangeet", using the couple's first name like the closet does)
   - items already in this look are shown as "In this look" and disabled
   - when the outfit slot is full, outfit items are disabled with the hint "Remove the current outfit first"
   - while a request is running, disable the picker so a double click can't send two requests

4. Picking an item sends POST { itemId }:
   - 201: refresh the look and announce "Added NAME to the look" in an aria-live region
   - 200 with warning: open RepeatWarningDialog, built on the existing dialog components and titled "Repeat warning". Show the server message and list each conflict as "Worn at COUPLE's EVENT on DATE (CIRCLE)". "Pick another" closes it and saves nothing. "Wear anyway" resends with confirm: true. Focus starts on "Pick another".
   - 409, 404 or 500: show the server's message in the ErrorDialog
   - a remove that fails also uses the ErrorDialog

5. States: loading; event not found (404) with a link back to /weddings; a load error with a Retry button; and an empty closet with an EmptyState linking to /closet.

6. Accessibility: the same rules as the other pages (labels, visible focus, the dialog focus trap and return, keyboard reachable). Phone width 375px: everything stacks to one column with no sideways scroll.

7. Add `/pics/` to .gitignore. It holds store photos that must not go in the public repo.

When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Show me the results and list the files you changed. Don't commit.
```

### Prompt 27 (continue)

```
You stopped before building the page. Please continue step 15: create the look builder page at app/weddings/[weddingId]/events/[eventId]/page.tsx and the components it needs (slots, ItemPicker, RepeatWarningDialog), following every point of my last message. The .gitignore change and the firstOfCouple export are already done, so keep them. When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Show me the results and list the files you changed. Don't commit.
```

### Prompt 28

```
On the look builder page (app/weddings/[weddingId]/events/[eventId]/page.tsx), the "first wears" number in the look summary is always 0. It is wrong because each item's usedAt also includes the current event.

Fix it: a piece counts as a first wear when it has not been worn at any OTHER event. That means every entry in its usedAt has the current event's id (or usedAt is empty). Keep the "repeats in this crowd" count as it is.

Change only this. Then run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Show me the results and list the files you changed. Don't commit.
```

### Prompt 29

```
Build step 16 from docs/PLAN.md: the /stats page (app/stats/page.tsx). The nav already links to it. The API is done: GET /api/stats returns { costPerWear, mostWorn, neverWorn }. Each item has id, name, category, color, cost, photoFileName and plannedWears, and costPerWear items also have costPerWear. Don't change the API.

Make it a "use client" page that fetches with apiFetch from lib/api.ts, in the same style and with the same shared components as the other pages (Window, EmptyState, PixelButton, ItemTradingCard or ItemCard, CategoryBadge).

1. Heading "Season stats". Under it, one short line: "Wears count every event an item is planned for, past and future."
2. Three summary numbers at the top. Also fetch GET /api/items at the same time (its items have plannedWears). Pieces in your closet = the number of items from /api/items. Total planned wears = the sum of plannedWears from /api/items. Never worn = the length of neverWorn.
3. Section "Cost per wear": every item from costPerWear, cheapest per wear first (the API already sorts it). Show the photo or the category placeholder, name, category, the price, planned wears, and cost per wear as money, for example "$30.00 per wear" and "$60.00 over 2 wears". Add a small lib/money.ts with formatMoney(n) using Intl.NumberFormat en-US USD, and use it everywhere on this page. If the list is empty, show an EmptyState: "Add a price to an item and plan it for an event to see cost per wear." with a link to /closet.
4. Section "Most worn": the top 5 from mostWorn, in order, with a rank number (1 to 5), name, photo and "N planned wears" (say "1 planned wear" for one). Empty state: "Nothing planned yet." with a link to /weddings.
5. Section "Never worn": every item from neverWorn, with photo, name and category. Add the line "Plan these for an upcoming event so they get worn." Empty state: "Every piece has a plan. Nice." (no button).
6. States: "Loading stats..." while it loads, and an error state with a Retry button, the same way the look builder page does it.
7. Use real lists (ul/ol) and section headings (h2) for each section. Make it look right at 375px wide with no sideways scrolling.

Only create app/stats/page.tsx and lib/money.ts. When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Show me the results and list the files you changed. Don't commit.
```

### Prompt 30

```
I've decided the app should not track cost at all. Remove cost from the whole app: database, API, pages, seed, checks and docs.

1. prisma/schema.prisma: remove the cost field from Item. Create a new migration with npx prisma migrate dev --name remove_item_cost, then run npx prisma generate. Don't edit the old migrations.
2. prisma/seed.ts: remove every cost value.
3. lib/validation.ts: remove MAX_COST, validateItemCost and cost from the item types. If a request still sends cost, treat it the same way as any other unknown field.
4. lib/serialize.ts: remove cost from both serializers and fix the comment that mentions cost per wear.
5. app/api/stats/route.ts: remove costPerWear. It now returns 200 { mostWorn, neverWorn }, everything else unchanged.
6. Remove cost from the frontend:
   - components/ItemForm.tsx: remove the "Cost (USD)" field and its checks.
   - components/ItemCard.tsx: remove cost from the ClosetItem type.
   - app/weddings/[weddingId]/events/[eventId]/page.tsx: remove cost from the LookItem type.
   - app/page.tsx: remove costPerWear from the stats type.
7. app/stats/page.tsx: remove the whole "Cost per wear" section, costPerWearLabel and the CostPerWearItem type. Keep Totals, Most worn and Never worn exactly as they are. Delete lib/money.ts, since nothing uses it anymore.
8. scripts/api-check.sh:
   - Remove cost from the test payloads.
   - Delete the negative-cost, 12.345 cost and patch-cost-to-null checks, plus every cost-per-wear check.
   - Rename the "no-cost" stats item to "Api Check Stats Item".
   - Fix the plannedWears check so it no longer expects "cost":null in the body.
   - Add one check that GET /api/stats has no "costPerWear" key.
   - Add one check that an item response has no "cost" key.
9. docs/PLAN.md: remove cost everywhere (Item model, route 14 input, route 20 output and its bullets, the /stats row, the add-item workflow, and risks 6 and 9). Stats are now "most worn and never worn".

Then run grep -rni "cost" on app, components, lib, prisma/schema.prisma, prisma/seed.ts, scripts and docs (skip lib/generated and the old migration files) and show me that nothing is left. Run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Show me the results, the new migration's SQL and the files you changed. Don't commit.
```

### Prompt 31

```
Build step 17: replace the create-next-app README.md with the real project README, and add two Mermaid diagrams. Docs only: don't change any code.

Read the actual code first (prisma/schema.prisma, docker-compose.yml, Dockerfile, .env.example, package.json, prisma.config.ts, app/, app/api/, lib/) so everything in the README matches what is really there. If docs/PLAN.md and the code disagree, the code wins.

The README needs these sections, in this order, in plain simple English with no emojis:

1. Title "Wedding Season Outfit Planner" and two or three sentences on what it does: plan outfits for every event of every wedding in a season, keep a photo closet, and get warned before repeating an outfit in front of the same circle of guests.
2. Who it's for: someone attending several Indian weddings in one season (mehndi, sangeet, wedding, reception) who doesn't want to be seen in the same outfit twice by the same crowd.
3. Tech stack: Next.js 16 (App Router) with React and TypeScript, Tailwind CSS v4, Prisma 7 with the PrismaPg adapter, PostgreSQL 17, Docker Compose. Use the exact versions from package.json.
4. Architecture: a Mermaid flowchart showing the browser, the Next.js pages, the API routes, lib (validation, serialize, uploads), the Prisma client, the Postgres container with the pgdata volume, and the uploads volume where photos are saved. Show that both containers run under Docker Compose and which ports are exposed (3000 for the app, 5433 on the host for the db).
5. Data model (ERD): a Mermaid erDiagram that matches prisma/schema.prisma exactly: Wedding, Event, Item, EventItem, the ItemCategory values, every field with its type, PK and FK markers, the relationships (Wedding 1 to many Event, Event many to many Item through EventItem), and a note that deleting a wedding cascades to its events and their looks, while deleting an item that is used at an event is blocked (409). There is no cost field.
6. Environment variables: a table with the name, what it's for and the safe example value from .env.example (DATABASE_URL, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB, UPLOADS_DIR). Say that inside Docker, docker-compose.yml sets DATABASE_URL and UPLOADS_DIR itself, and that .env is gitignored and you make it with cp .env.example .env.
7. Run it with Docker (the main way): clone, cp .env.example .env, docker compose up --build -d, and explain that migrations run on their own when the app container starts (prisma migrate deploy in the Dockerfile CMD). Then seed with docker compose exec app npx prisma db seed. Then open http://localhost:3000.
8. Run it for development (optional): npm install, docker compose up -d db, npm run db:migrate, npm run db:seed, npm run dev.
9. Persistence: docker compose down then docker compose up -d keeps the data and photos because of the pgdata and uploads named volumes. Only docker compose down -v deletes them.
10. Pages and URLs: a table of every page (/, /weddings, /weddings/[weddingId], /weddings/[weddingId]/events/[eventId], /closet, /stats) with one line each on what you can do there.
11. API routes: a table of every route in app/api with the method, the path and what it does, taken from the actual route files.
12. How to try the two main workflows: numbered steps a grader can follow with the seed data.
    - Workflow A: stock the closet. Add an item with a photo, see it in the closet, edit it, then try to delete an item that's used at an event and see the 409 message.
    - Workflow B: plan a wedding's looks. Add a wedding, add an event, open the event, pick an outfit, then pick an outfit already worn at another wedding with the same circle and see the repeat warning (Pick another or Wear anyway), add accessories, and look at the summary and the stats page.
13. Checks: how to run npm run lint, npm run build and bash scripts/api-check.sh (it needs the app on localhost:3000 and the seed data), and what the script covers.
14. Project structure: a short tree of the main folders (app, app/api, components, lib, prisma, scripts, docs) with one line each.
15. Known limits: copy the short list from the risks section of docs/PLAN.md, in plain words.

Don't put any real secrets, personal info or my store photos in the README. Make sure both Mermaid diagrams are valid. Don't use characters inside node labels that break Mermaid, such as unquoted brackets or slashes; put labels in double quotes.

When done, run npm run lint and npm run build. Both must pass. Show me the full README, then list the files you changed. Don't commit.
```

### Prompt 32

```
I checked the README against prisma/seed.ts and found mistakes. Fix only these in README.md, docs only:

1. "Run it with Docker": the seed adds eleven items, but only the six outfits have photos. The accessories have none. Say that correctly.
2. "Try the two main workflows" intro: the green silk saree is planned for Priya and Arjun's Wedding Ceremony and Meera and Rohan's Reception, not both wedding ceremonies. Fix that sentence.
3. Workflow B steps 3 and 4 are wrong. The saree is already in Meera and Rohan's Reception look, so adding it again gives a 409 duplicate, not the repeat warning, and every seed event already has an outfit. Rewrite them so they use the new wedding from step 1 (circle "college friends"):
   - Step 3: open the new event to get to the look builder.
   - Step 4: pick the "Pink paisley co-ord set" as the outfit. It was worn at Priya and Arjun's Sangeet, which has the same circle, so the repeat warning appears listing that event. "Pick another" saves nothing; "Wear anyway" saves it with confirm: true.
   - Add one line: if you pick an outfit nobody in that circle has seen, such as the "Plum printed kurta set", it saves right away with no warning.
4. Architecture diagram: the arrow from pages to api is drawn twice. Remove the plain "pages --> api" line inside the app container subgraph and keep the one labeled "JSON over fetch".

Change nothing else. Then run npm run lint and npm run build. Both must pass. Show me the changed parts of the README. Don't commit.
```

### Prompt 33

```
Visual pass, part 1 of 2: the foundation. Restyle the app from the pink pixel look to the "royal game" look in design/royal-game-preview.html. Open that file and use it as the source of truth for colors, fonts, borders, shadows and spacing. This is a restyle only: don't change any behavior, API calls, routes, validation, text the API checks depend on, or component props. Part 2 (closet board, look builder loadout, stats) comes in a later prompt, so in this part only give those pages the new shared components and colors. Don't build the board or loadout layouts yet.

1. Theme tokens in app/globals.css. Replace the pink tokens with names that describe the new palette, and update every class that uses the old names across app/ and components/, so no old token names (page, window, hot-pink, hot-pink-deep, lilac, soft-pink, lilac-shadow, plum, rose, panel-border) are left:
   - bg #FBF6EE, bg2 #F2E9DB, panel #FFFDF9, line rgba(110,60,30,.16)
   - ink #3A0E1F, soft #6E5A55, gold #C9A04A, gold-text #9A6B12 (gold for text, since #C9A04A is too light to read on ivory)
   - rani #B0244F, emerald #1E7A5F, lapis #2F4E9E
   - Replace the six category colors with soft tints that fit the palette, and check that their text still has 4.5:1 contrast.
2. Fonts in app/layout.tsx with next/font/google:
   - Rozha One for display headings.
   - Tiro Devanagari Hindi (latin and devanagari subsets) for the Devanagari accents.
   - Space Grotesk 400/500/600 as the body font.
   - VT323 for game readouts and small labels.
   Remove Silkscreen. Set up font-display, font-dev, font-sans and font-pixel tokens.
3. Page background: ivory bg with the faint gold jaali lattice from the preview (the #jl pattern at about 10% opacity), fixed behind everything, with pointer-events none and aria-hidden. Remove the sparkle icons from the layout. Widen main to about max-w-6xl so the later board layout has room; keep the same side padding on phones.
4. Header as the HUD from the preview:
   - Logo "wedding season" in Rozha One, with "शादी सीज़न" in Tiro Devanagari next to it in gold-text. Give the Devanagari span lang="hi".
   - Nav links Home, Weddings, Closet, Stats as tabs with VT323 key hints [1] [2] [3] [4]. The active tab gets a panel background and a gold bottom line, like the preview's aria-current style. Each tab is at least 44px tall.
   - Pressing 1 to 4 goes to that page, but not while typing in an input, textarea or select, and not while a dialog is open.
   - Under the header, a gold double rule (border-bottom 3px double gold) and the thin pietra dura inlay strip (the #inlay pattern, 22px tall, aria-hidden).
   - Leave out the "LOOKS STYLED" meter and the repeats pill for now (part 2).
5. Shared components, same props and behavior, new look:
   - Window: a panel with a 1px gold border, a second thin gold line inset 6px inside it (like the preview's .post), a soft warm shadow, 16px corners, and the title in Rozha One. Remove the three window dots.
   - PixelButton and pixelButtonClass: primary is the gold gradient pill from the preview's .cta (dark ink text). Secondary is a transparent pill with a 1px line border. Add a "danger" variant in rani with white text, and use it for the confirm button in delete dialogs. Minimum 44px tall. Keep the PixelButton name so nothing else breaks.
   - DialogModal, ConfirmDialog and ErrorDialog: a panel with a 2px gold border and the notched corners from the preview's .toast (clip-path polygon). Title in VT323 uppercase gold-text, like "REPEAT WARNING". Warm translucent backdrop. Keep all focus, Escape and inert behavior exactly as it is.
   - RepeatWarningDialog: the game style from the preview's toast, with the "REPEAT WARNING" title, "Pick another" as secondary and "Wear anyway" as danger (rani).
   - Field inputs: panel background, 1px border that has at least 3:1 contrast against the background, gold-text focus outline, labels in Space Grotesk 500.
   - EmptyState, CategoryBadge, EventCard, WeddingCard, ItemCard, ItemTradingCard, PhotoUploader, DressForm placeholder: new colors and fonts, same layout. Event names on cards use Rozha One.
   - Focus outline everywhere: 2px gold-text with a 2px offset.
6. Home and Weddings pages (/, /weddings, /weddings/[weddingId]) use the new components and colors. Headings in Rozha One, small labels and counts in VT323.
7. Respect prefers-reduced-motion. No emojis. Keep everything readable and usable at 375px wide with no sideways scrolling.

When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. Then grep app and components for the old token names (hot-pink, lilac, plum, rose, soft-pink, panel-border, font-display used for Silkscreen) and show me nothing is left. List the files you changed. Don't commit.
```

### Prompt 34

```
Visual pass, part 2 of 4: make the home page (app/page.tsx) the Board from design/royal-game-preview.html. Open the file and match its board view closely: the .boardTop, .post, .slots5, .cta, .chips, .boards, .cov, .masonry, .pin, .ph, .equip, .label and .tags styles, and the .meter and .streak in the HUD. Right now the home page still has the old three-window layout (Upcoming weddings, Season at a glance, Quick links). Replace it. Don't change any API route.

1. Data: load GET /api/weddings, GET /api/items, and GET /api/weddings/[weddingId] for each wedding that hasn't ended, all at the same time. Show "Loading the board..." while loading, and an error state with Retry, like the other pages.
2. "Up next" post (left column, like .post): the next event whose date is today or later, across all weddings.
   - Small gold-text "Up next".
   - The event name big in Rozha One, with its Devanagari after it from a small lib/devanagari.ts map (Mehndi मेहंदी, Haldi हल्दी, Sangeet संगीत, Wedding शादी, Wedding Ceremony शादी, Reception रिसेप्शन, Cocktail कॉकटेल; case-insensitive; nothing if not in the map), with lang="hi" and aria-hidden="true".
   - A rani countdown pill: "today", "tomorrow" or "in N days".
   - "COUPLE · Weekday Month Day, TIME".
   - The 5-segment slot bar (Outfit, Jewelry, Shoes, Bag, Dupatta; filled segments in emerald) with the text "N of 5 slots equipped · shoes and dupatta still open", naming the open ones, or "Full look" when all 5 are filled. The bar has aria-label with the same sentence.
   - A gold "Open loadout" button linking to that event's look builder.
   - If there's no upcoming event, the post says "No functions coming up" with a link to /weddings.
3. Right column: "Your closet" in Rozha One, a note "N pieces · Equip adds a piece to the up next look", and category filter chips (All, Outfit, Jewelry, Shoes, Bag, Dupatta, Other) as aria-pressed buttons, at least 44px tall. Below, two small secondary pills: "Add a wedding" (to /weddings) and "Add to closet" (to /closet).
4. "Wedding boards" section, header "Wedding boards" with the note "N weddings · M functions": one card per wedding, upcoming ones first, then past ones.
   - Each card has a 3-photo collage like .cov (one big photo on the left, two stacked on the right, equal rows), using photos of items planned at that wedding's events. If there are fewer than 3 photos, fill the gaps with SilkTile.
   - Under it, the couple names in Rozha One and "Haldi, Sangeet, Reception · January 2027" (the event names, then the month).
   - Past weddings get a small VT323 "PAST" tag. Don't fade them with opacity: all text keeps 4.5:1 contrast.
   - The card links to /weddings/[weddingId].
5. "All pieces" section: a masonry pin grid (CSS columns, like .masonry) of every closet item, filtered by the chips.
   - Each pin shows the photo at its natural aspect ratio with rounded corners and a soft shadow.
   - Items without a photo use a new shared component components/SilkTile.tsx: a soft gradient per category with the feTurbulence silk texture (the #fo filter from the preview) and the category in VT323. Different aspect ratios per category, so the masonry looks natural.
   - A sewn fabric label overlapping the bottom of the photo, like .label: slightly rotated, dashed stitch inside, small punched hole, name in bold, then "Category · Fresh, never worn", "Category · Worn once" or "Category · Worn N times" from plannedWears.
   - Under it, hashtags in VT323 gold-text from usedAt, built from the first name of the couple and the event name, like "#meeras-haldi" and "#priyas-wedding-ceremony". Use "#never-worn" in emerald when there are none.
6. Equip button on each pin, like .equip (rani pill): it adds the piece to the up next event using the same POST /api/events/[eventId]/items flow as the look builder.
   - A 200 warning opens the existing RepeatWarningDialog: Pick another saves nothing, Wear anyway resends with confirm: true.
   - A 409 or other error opens the existing ErrorDialog.
   - On success, announce "Added NAME to EVENT" in a role="status" region and refresh the board.
   - Disable all Equip buttons while a request runs. Hide the button when there's no upcoming event, or when the piece is already in that look (show a small "In the look" tag instead).
   - The button shows on hover and focus-within on wide screens, and is always visible on touch screens and below 760px, so it can always be reached.
7. HUD meter in the header (a client component used by components/NavBar.tsx), like the preview's .meter:
   - "LOOKS STYLED" in VT323, the striped gold bar and "X/Y", where Y is the number of events across all weddings (sum of eventCount) and X is how many events have an outfit (distinct eventIds in the usedAt of OUTFIT items).
   - Next to it, the .streak pill "N repeats in the same crowd": for each OUTFIT item, group its usedAt by normalized circle (lib/circle.ts) and add up (count - 1) for each group. N is emerald when 0, rani otherwise.
   - Use GET /api/items and GET /api/weddings. Refetch when the route changes and after an Equip, so it stays current. Hide it quietly while loading or on error.
   - The bar has an accessible name like "4 of 6 looks styled". On phones the meter wraps under the tabs.
8. Layout: two columns on top (post about 340px, closet on the right), one column below 760px. No sideways scrolling at 375px. Respect prefers-reduced-motion. No emojis.
9. Update the README "/" row in "Pages and URLs" to describe the board: up next, wedding boards, the pin grid and Equip.

When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. List the files you changed. Don't commit.
```

### Prompt 35

```
I tested the new home board. It looks right; fix only these problems:

1. Past weddings: the Priya & Arjun board says "No functions planned" and its collage is only silk tiles, because the page only loads details for weddings that haven't ended. Load GET /api/weddings/[weddingId] for every wedding, so past boards also show their event names and month, and their collage uses photos of items planned at their events.
2. HUD pill grammar: say "1 repeat in the same crowd" for one and "N repeats in the same crowd" otherwise.
3. Each Equip button needs an aria-label with the piece and the event, like "Equip Pink potli bag for Haldi", so screen reader users know which piece it is.
4. Outfits: when the up next look already has an outfit, don't show Equip on outfit pins. Show a small tag "Outfit slot full" instead, like the "In the look" tag, so nobody clicks a button that can only fail. Accessories keep Equip.
5. Phones: below 640px, show the pin grid in 2 columns instead of 1, with the label text a little smaller so it still fits without overflowing.

Change nothing else. Then run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. List the files you changed. Don't commit.
```

### Prompt 36

```
Visual pass, part 3 of 4: the look builder as the game loadout. Use the loadout view in design/royal-game-preview.html (the .lvl, .load, .hero, .slot, .statsBox, .ach, .seal, .inv and .strip styles, the #arch clip path and the arch outline SVG) as the reference. Keep every behavior of app/weddings/[weddingId]/events/[eventId]/page.tsx exactly as it is: the same API calls, the repeat warning flow, the outfit-slot and in-look disabled states, the double-submit guard, the aria-live announcements, the loading, 404, error and empty states, and the Remove buttons. Don't change any API route.

1. Level header:
   - Small VT323 gold-text line "LEVEL N OF M · COUPLE NAMES", where N is this event's position in its wedding's events in date order and M is the number of events in that wedding.
   - The event name as the h1 in Rozha One. If the name is a known function, add its Devanagari after it in Tiro Devanagari, with lang="hi" and aria-hidden="true" so screen readers don't read it twice. Use the existing map in lib/devanagari.ts.
   - Under it, date, 12-hour time and dress code in soft text.
   - The back link becomes a secondary pill "Back to COUPLE NAMES" on the right, like the preview's "Back to board".
2. Hero: the outfit photo inside the cusped Mughal arch (the #arch clip path, aspect 3:4) with the thin gold arch outline SVG on top, and a sewn fabric label at the bottom left like the preview's .label (name in bold, then "Outfit · first wear", "Outfit · worn once" or "Outfit · worn N times", counting only other events). With no outfit, show the empty arch in bg2 with "No outfit yet" and the existing "Choose an outfit" button.
3. Slots: one gold-framed tile per category (Outfit, Jewelry, Shoes, Bag, Dupatta, Other) with the notched corners from the preview's .slot. Each tile shows a thumbnail of the first item in that slot (photo, or an empty "+" box), the category in VT323, the item name or "Empty slot", and a count when there is more than one piece. Show a rarity label in VT323 based on how many other events the piece was worn at: FRESH in emerald (0), WORN ONCE in lapis (1), WORN OFTEN in rani (2 or more). The selected slot has a rani frame. Keep them as aria-pressed buttons with aria-controls on the inventory.
4. Under the slots, keep a plain list "In this look" with each piece's name and its Remove button (secondary pill, 44px), so removing still works with the keyboard and screen readers.
5. Stats box like the preview's .statsBox, with VT323 labels and Rozha One numbers:
   - FRESHNESS = first wears / pieces, as a %. Show "0%" when the look is empty.
   - REPEATS = the existing repeats in this crowd count.
   - SLOTS = how many of Outfit, Jewelry, Shoes, Bag and Dupatta have at least one piece, out of 5.
   Use the same first-wear and repeat logic that's there now. Each stat also gets visually hidden text so it reads as a full sentence, like "Freshness 100 percent".
6. Achievement seals like the preview's .seal: "No repeats in this crowd" (pieces > 0 and repeats = 0), "Full look, 5 of 5" (all five main slots filled), "All fresh pieces" (pieces > 0 and every piece is a first wear). Locked seals are greyed with the text "(locked)", so the state never depends on color alone.
7. Feedback after a successful add:
   - The slot that changed plays the short .pop animation.
   - If a seal goes from locked to unlocked, show a small gold chip at the top center, "Achievement unlocked: SEAL NAME", for about 2.6 seconds, in a role="status" region.
   - No animation under prefers-reduced-motion. The chip text still shows.
8. Inventory: the picker becomes "Inventory: CATEGORY" with a horizontal, scroll-snapping strip of notched tiles like the preview's .strip. Each tile shows the thumbnail, name, rarity label, and "Never worn" or "Worn at Meera's Haldi, ...". Keep the "In this look" and "Remove the current outfit first" states, the disabled logic and the button semantics exactly. On wide screens the strip may wrap into a grid if that's easier to use.
9. Accessories without a photo: use the existing components/SilkTile.tsx everywhere on this page instead of an empty box.
10. Layout: hero on the left and slots, stats and seals on the right on wide screens; one column on phones. No sideways scrolling at 375px except inside the inventory strip.
11. Update the README: the look builder row in "Pages and URLs" and Workflow B step 6 should talk about the slots, the freshness, repeats and slots stats, and the achievement seals, not the old summary chips.

When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. List the files you changed. Don't commit.
```

### Prompt 36 (continue)

```
You stopped after adding the loadout CSS to app/globals.css. The look builder page itself (app/weddings/[weddingId]/events/[eventId]/page.tsx) and the README are not changed yet. Keep the CSS you added and continue prompt 36 from step 1: build the level header, the arch hero, the slot tiles, the "In this look" list with Remove buttons, the stats box, the achievement seals with the unlock chip and pop animation, the inventory strip and SilkTile for accessories, then update the README rows from step 11. Keep every existing behavior exactly the same. When done, run npm run lint, npm run build and bash scripts/api-check.sh, show me the results and list the files you changed. Don't commit.
```

### Prompt 37

```
I tested the new loadout. It looks right; fix only these problems:

1. Repeats should only count outfits, the same rule as the API (only outfits get a repeat warning) and the header pill. Right now adding Kundan jhumkas makes REPEATS 1 and locks "No repeats in this crowd". In the look builder, count a piece as a repeat only if its category is OUTFIT and it was worn at another event whose circle matches after normalizing. The REPEATS stat and the "No repeats in this crowd" seal both use this. Leave the rarity labels (FRESH, WORN ONCE, WORN OFTEN) and FRESHNESS as they are.
2. Give each Remove button an aria-label with the piece name, like "Remove Teal bandhani kurta set", so screen reader users know which one it removes.
3. Phones: below 760px, cap the arch hero at about 260px wide and center it, so the slots show up sooner.
4. Header on phones: the "N repeats in the same crowd" pill gets cut off at the right edge. Let the meter wrap so the pill moves onto its own line and is fully visible at 375px.

Change nothing else. Then run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. List the files you changed. Don't commit.
```

### Prompt 38

```
Visual pass, part 4 of 4 (the last one): the closet, the weddings list and the stats page in the board style from design/royal-game-preview.html, so every page matches the home board. Keep all behavior: add, edit and delete items (including the 409 "Worn at ..." ErrorDialog), photo upload, add, edit and delete weddings with the ConfirmDialog, and the same API calls. Don't change any API route.

1. Shared pieces first. Move the pin and the wedding board card out of app/page.tsx into components so all pages use the same ones:
   - components/PinCard.tsx: the photo or SilkTile, the sewn fabric label and the hashtags, exactly as on the home board, with a slot for action buttons in the top right corner.
   - components/WeddingBoardCard.tsx: the 3-photo collage, the couple names, the "events · month" line and the PAST tag, with a slot for actions under it.
   - The helpers they need (first name, hashtag, wear status) go in a small lib/board.ts.
   - The home page keeps working and looking the same.
2. Closet (app/closet/page.tsx):
   - Header row: "Your closet" in Rozha One, the note "N pieces", and a gold "Add item" button.
   - The category tabs become the same 44px chips as the home board. Keep the current keyboard support and the aria pattern the tabs use now, or switch to aria-pressed buttons like the home chips; either is fine as long as it works with the keyboard.
   - Remove the big Browse window with the arrow buttons. The masonry PinCard grid replaces it and the old grid.
   - Each pin gets two small pills in its corner, "Edit" (opens the ItemForm) and "Delete" (opens the ConfirmDialog), each with an aria-label naming the piece, like "Edit Green silk saree". They're visible on hover and focus-within on wide screens, and always visible on touch screens and below 760px.
   - Two pin columns on phones, like the home page.
   - Empty states: no items at all shows EmptyState with "Add item"; an empty category shows "No CATEGORY pieces yet."
3. Weddings list (app/weddings/page.tsx): show upcoming and past weddings as WeddingBoardCard tiles in a responsive grid, with Edit and Delete pills under each card and the gold "Add wedding" button in the header. Keep the delete ConfirmDialog with the event count. Past weddings keep full contrast with the PAST tag, not faded.
4. Wedding page (app/weddings/[weddingId]/page.tsx): event cards show the event name in Rozha One with its Devanagari from lib/devanagari.ts (lang="hi", aria-hidden="true"), and small thumbnails of the look's pieces (photo or SilkTile) instead of only names. Keep the Plan look, Edit and Delete buttons.
5. Stats (app/stats/page.tsx):
   - Totals as a .statsBox-style panel: VT323 labels (PIECES, PLANNED WEARS, NEVER WORN) with big Rozha One numbers and visually hidden full sentences.
   - "Most worn" as a ranked list with big gold-text Rozha One rank numbers, a thumbnail (photo or SilkTile), the name and "N planned wears".
   - "Never worn" as a small PinCard grid with #never-worn tags, and the line "Plan these for an upcoming function so they get worn."
   - Keep the loading, error and empty states.
6. Remove anything the old pink design left behind that nothing uses anymore, like the DressForm browse view or ItemTradingCard, if no page imports them after this change. Run a search to make sure before deleting a file.
7. Update the README: the /closet and /weddings rows in "Pages and URLs", and Workflow A step 1 (there is no browse view with arrow buttons anymore; you filter with the chips and use Edit and Delete on each pin). Update the /closet row in docs/PLAN.md the same way.
8. No sideways scrolling at 375px on any page. 44px touch targets. Respect prefers-reduced-motion. No emojis.

When done, run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. List the files you changed or deleted. Don't commit.
```

### Prompt 39

```
I tested the last restyle. It looks right; fix only these problems:

1. Blank thumbnails: on the wedding page event cards and in the stats "Most worn" list, accessories without a photo show an empty beige box. The SilkTile renders inside the thumbnail but has no height, so it collapses to 0. Make SilkTile fill its container (full width and height) when it is used as a small thumbnail, without changing how it looks on the home board, the closet pins and the look builder, where it already works.
2. Wedding page event cards: under the thumbnails, only the outfit's name shows. List every piece in the look, like "Magenta gota kurta, Gold embellished juttis, Pink potli bag".
3. Stats totals: make the three numbers big Rozha One numbers (about 36px), like the stats box in the look builder.

Change nothing else. Then run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. List the files you changed. Don't commit.
```

### Prompt 40

```
On the closet page I couldn't find how to edit my pieces. The Edit and Delete pills on each pin only appear when you hover over the pin on a laptop, and clicking the photo does nothing. Fix it:

1. On the closet page, always show the Edit and Delete pills on every pin, on all screen sizes. Don't hide them until hover. Keep the hover-only Equip button on the home board as it is.
2. Clicking a pin's photo or its fabric label on the closet page opens the same edit form as the Edit pill. Use a real button or link for this so it works with the keyboard, with an accessible name like "Edit Kundan jhumkas". Don't put a button inside another button.
3. Keep everything else the same: the Delete flow with the confirm dialog and the 409 "Worn at ..." error, photo upload, and the 44px touch targets.

Don't run the seed. Change nothing else. Then run npm run lint, npm run build and bash scripts/api-check.sh. All must pass. List the files you changed. Don't commit.
```
