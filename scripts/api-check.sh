#!/usr/bin/env bash
# Smoke checks for the weddings CRUD routes (routes 1-5), the events CRUD
# routes (routes 6-10), the look builder routes (routes 11-12), the items
# CRUD routes (routes 13-17), the photo upload/serve routes (routes
# 18-19), and the stats route (route 20).
# Usage: scripts/api-check.sh [base-url]  (default: http://localhost:3000)

set -u

BASE_URL="${1:-http://localhost:3000}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STAMP="$(date +%s)"
WEDDING_ID=""
EVENT_ID=""
WEDDING_DELETED=0
ITEM_ID=""
ITEM2_ID=""
LOOK_WEDDING_ID=""
LOOK_WEDDING2_ID=""
PHOTO1_NAME=""
PHOTO2_NAME=""
PHOTO3_NAME=""
BIG_PHOTO_DIR=""
STATS_ITEM_ID=""
STATS_EVENT_ID=""
STAT_CPW_FILE="$(mktemp)"
STAT_MOSTWORN_FILE="$(mktemp)"
STAT_NEVERWORN_FILE="$(mktemp)"
PASS_COUNT=0
FAIL_COUNT=0
SKIP_COUNT=0
BODY_FILE="$(mktemp)"

cleanup() {
  if [ -n "$STATS_ITEM_ID" ]; then
    # The item blocks with a 409 while it is still linked to an event.
    if [ -n "$STATS_EVENT_ID" ]; then
      curl -s -o /dev/null -X DELETE "$BASE_URL/api/events/$STATS_EVENT_ID/items/$STATS_ITEM_ID"
    fi
    curl -s -o /dev/null -X DELETE "$BASE_URL/api/items/$STATS_ITEM_ID"
  fi
  if [ -n "$WEDDING_ID" ] && [ "$WEDDING_DELETED" != "1" ]; then
    curl -s -o /dev/null -X DELETE "$BASE_URL/api/weddings/$WEDDING_ID"
  fi
  if [ -n "$LOOK_WEDDING_ID" ]; then
    curl -s -o /dev/null -X DELETE "$BASE_URL/api/weddings/$LOOK_WEDDING_ID"
  fi
  if [ -n "$LOOK_WEDDING2_ID" ]; then
    curl -s -o /dev/null -X DELETE "$BASE_URL/api/weddings/$LOOK_WEDDING2_ID"
  fi
  if [ -n "$ITEM_ID" ]; then
    curl -s -o /dev/null -X DELETE "$BASE_URL/api/items/$ITEM_ID"
  fi
  if [ -n "$ITEM2_ID" ]; then
    curl -s -o /dev/null -X DELETE "$BASE_URL/api/items/$ITEM2_ID"
  fi
  # Orphan photos (only left over when a check above failed): attach each to
  # a throwaway item and delete it, so the server removes the file.
  for photo in "$PHOTO1_NAME" "$PHOTO2_NAME" "$PHOTO3_NAME"; do
    if [ -n "$photo" ]; then
      ITEM_ID=$(curl -s -X POST "$BASE_URL/api/items" \
        -H 'Content-Type: application/json' \
        -d "{\"name\":\"Api Check Orphan\",\"category\":\"OTHER\",\"photoFileName\":\"$photo\"}" \
        | grep -o '"id":"[^"]*"' | head -n 1 | cut -d '"' -f 4)
      if [ -n "$ITEM_ID" ]; then
        curl -s -o /dev/null -X DELETE "$BASE_URL/api/items/$ITEM_ID"
      fi
      ITEM_ID=""
    fi
  done
  if [ -n "$BIG_PHOTO_DIR" ]; then
    rm -rf "$BIG_PHOTO_DIR"
  fi
  rm -f "$BODY_FILE" "$STAT_CPW_FILE" "$STAT_MOSTWORN_FILE" "$STAT_NEVERWORN_FILE"
}
trap cleanup EXIT

# check <label> <expected-status> <actual-status>
check() {
  local label="$1" expected="$2" actual="$3"
  if [ "$expected" = "$actual" ]; then
    PASS_COUNT=$((PASS_COUNT + 1))
    printf 'PASS  %s (expected %s, got %s)\n' "$label" "$expected" "$actual"
  else
    FAIL_COUNT=$((FAIL_COUNT + 1))
    printf 'FAIL  %s (expected %s, got %s)\n' "$label" "$expected" "$actual"
  fi
}

# skip <label>  (for checks that depend on optional seed data)
skip() {
  SKIP_COUNT=$((SKIP_COUNT + 1))
  printf 'SKIP  %s\n' "$1"
}

# request <method> <path> [extra curl args...] -> prints status code
request() {
  local method="$1" path="$2"
  shift 2
  curl -s -o "$BODY_FILE" -w '%{http_code}' -X "$method" "$BASE_URL$path" "$@"
}

# check_body <label> <needle>  (greps the last response body)
check_body() {
  local label="$1" needle="$2"
  if grep -qF -- "$needle" "$BODY_FILE"; then
    PASS_COUNT=$((PASS_COUNT + 1))
    printf 'PASS  %s\n' "$label"
  else
    FAIL_COUNT=$((FAIL_COUNT + 1))
    printf 'FAIL  %s (did not find %s in the response)\n' "$label" "$needle"
  fi
}

# check_list <label> <list-file> <needle>  (needle must appear in one list)
check_list() {
  local label="$1" file="$2" needle="$3"
  if grep -qF -- "$needle" "$file"; then
    PASS_COUNT=$((PASS_COUNT + 1))
    printf 'PASS  %s\n' "$label"
  else
    FAIL_COUNT=$((FAIL_COUNT + 1))
    printf 'FAIL  %s (did not find %s in the list)\n' "$label" "$needle"
  fi
}

# check_not_in_list <label> <list-file> <needle>  (needle must not appear)
check_not_in_list() {
  local label="$1" file="$2" needle="$3"
  if grep -qF -- "$needle" "$file"; then
    FAIL_COUNT=$((FAIL_COUNT + 1))
    printf 'FAIL  %s (found %s in the list)\n' "$label" "$needle"
  else
    PASS_COUNT=$((PASS_COUNT + 1))
    printf 'PASS  %s\n' "$label"
  fi
}

extract_id() {
  grep -o '"id":"[^"]*"' "$BODY_FILE" | head -n 1 | cut -d '"' -f 4
}

extract_photo_name() {
  grep -o '"photoFileName":"[^"]*"' "$BODY_FILE" | head -n 1 | cut -d '"' -f 4
}

printf 'Checking API at %s\n\n' "$BASE_URL"

CODE=$(request GET /api/weddings)
check "list weddings" 200 "$CODE"

CREATE_PAYLOAD=$(printf '{"coupleNames":"Api Check %s","city":"San Jose","circle":"College Friends","startDate":"2026-06-10","endDate":"2026-06-15","notes":"temporary wedding from api-check"}' "$STAMP")
CODE=$(request POST /api/weddings -H 'Content-Type: application/json' -d "$CREATE_PAYLOAD")
check "create a valid wedding" 201 "$CODE"
WEDDING_ID=$(extract_id)

CODE=$(request POST /api/weddings -H 'Content-Type: application/json' -d '{"coupleNames":"No City","circle":"College Friends","startDate":"2026-06-10","endDate":"2026-06-15"}')
check "create with missing city" 400 "$CODE"

CODE=$(request POST /api/weddings -H 'Content-Type: application/json' -d '{"coupleNames":"Backwards Dates","city":"San Jose","circle":"College Friends","startDate":"2026-06-15","endDate":"2026-06-10"}')
check "create with endDate before startDate" 400 "$CODE"

CODE=$(request POST /api/weddings -H 'Content-Type: application/json' -d 'not json')
check "create with a body that is not JSON" 400 "$CODE"

CODE=$(request GET "/api/weddings/$WEDDING_ID")
check "get the new wedding" 200 "$CODE"

CODE=$(request GET /api/weddings/00000000-0000-0000-0000-000000000000)
check "get an unknown id" 404 "$CODE"

CODE=$(request PATCH "/api/weddings/$WEDDING_ID" -H 'Content-Type: application/json' -d '{"city":"Santa Clara"}')
check "patch the city" 200 "$CODE"

CODE=$(request PATCH "/api/weddings/$WEDDING_ID" -H 'Content-Type: application/json' -d '{"endDate":"2026-06-01"}')
check "patch endDate before startDate" 400 "$CODE"

CODE=$(request PATCH "/api/weddings/$WEDDING_ID" -H 'Content-Type: application/json' -d '{"coupleNames":"   "}')
check "patch coupleNames to whitespace" 400 "$CODE"

CODE=$(request PATCH "/api/weddings/$WEDDING_ID" -H 'Content-Type: application/json' -d '{"city":""}')
check "patch city to empty string" 400 "$CODE"

CODE=$(request PATCH "/api/weddings/$WEDDING_ID" -H 'Content-Type: application/json' -d '{"circle":null}')
check "patch circle to null" 400 "$CODE"

CODE=$(request GET "/api/weddings/$WEDDING_ID")
check "get the wedding after bad patches" 200 "$CODE"
check_body "couple names unchanged after bad patches" '"coupleNames":"Api Check'

# ---- Events (routes 6-10), inside the wedding 2026-06-10..2026-06-15 ----

EVENT_PAYLOAD=$(printf '{"name":"Mehndi Api Check %s","date":"2026-06-12","startTime":"18:00","dressCode":"Colorful"}' "$STAMP")
CODE=$(request POST "/api/weddings/$WEDDING_ID/events" -H 'Content-Type: application/json' -d "$EVENT_PAYLOAD")
check "create an event inside the wedding dates" 201 "$CODE"
EVENT_ID=$(extract_id)

CODE=$(request POST "/api/weddings/$WEDDING_ID/events" -H 'Content-Type: application/json' -d '{"name":"Rehearsal","date":"2026-06-20"}')
check "create an event with a date outside the range" 400 "$CODE"
check_body "outside-range message shows the allowed range" '"Date must be between 2026-06-10 and 2026-06-15"'

CODE=$(request POST "/api/weddings/$WEDDING_ID/events" -H 'Content-Type: application/json' -d '{"name":"Sangeet","date":"2026-06-12","startTime":"25:00"}')
check "create an event with startTime 25:00" 400 "$CODE"

CODE=$(request POST "/api/weddings/$WEDDING_ID/events" -H 'Content-Type: application/json' -d '{"date":"2026-06-12"}')
check "create an event with a missing name" 400 "$CODE"

CODE=$(request POST "/api/weddings/00000000-0000-0000-0000-000000000000/events" -H 'Content-Type: application/json' -d '{"name":"Nowhere","date":"2026-06-12"}')
check "create an event on an unknown wedding" 404 "$CODE"

CODE=$(request GET "/api/weddings/$WEDDING_ID/events")
check "list the wedding's events" 200 "$CODE"
check_body "event list contains the new event" '"name":"Mehndi Api Check'

CODE=$(request GET "/api/events/$EVENT_ID")
check "get the event" 200 "$CODE"
check_body "event response includes the wedding circle" '"circle":"College Friends"'

CODE=$(request PATCH "/api/events/$EVENT_ID" -H 'Content-Type: application/json' -d '{"startTime":"19:30"}')
check "patch startTime to 19:30" 200 "$CODE"
check_body "patched startTime is 19:30" '"startTime":"19:30"'

CODE=$(request PATCH "/api/events/$EVENT_ID" -H 'Content-Type: application/json' -d '{"date":"2026-06-20"}')
check "patch the event date outside the range" 400 "$CODE"

CODE=$(request PATCH "/api/events/$EVENT_ID" -H 'Content-Type: application/json' -d '{"name":"   "}')
check "patch the event name to whitespace" 400 "$CODE"

CODE=$(request PATCH "/api/weddings/$WEDDING_ID" -H 'Content-Type: application/json' -d '{"startDate":"2026-06-13"}')
check "patch wedding dates so the event would be outside" 400 "$CODE"
check_body "wedding patch message counts the events" 'would be outside the new date range'

EVENT2_PAYLOAD=$(printf '{"name":"Ceremony Api Check %s","date":"2026-06-14","startTime":"10:00"}' "$STAMP")
CODE=$(request POST "/api/weddings/$WEDDING_ID/events" -H 'Content-Type: application/json' -d "$EVENT2_PAYLOAD")
check "create a second event" 201 "$CODE"
EVENT2_ID=$(extract_id)

CODE=$(request DELETE "/api/weddings/$WEDDING_ID")
check "delete the wedding with its events" 204 "$CODE"
WEDDING_DELETED=1

CODE=$(request GET "/api/events/$EVENT_ID")
check "get the first event after the wedding delete" 404 "$CODE"

CODE=$(request GET "/api/events/$EVENT2_ID")
check "get the second event after the wedding delete" 404 "$CODE"

CODE=$(request GET "/api/weddings/$WEDDING_ID")
check "get the deleted wedding again" 404 "$CODE"

# ---- Items (routes 13-17) ----

ITEM_PAYLOAD=$(printf '{"name":"Api Check Kurta %s","category":"OUTFIT","color":"Teal","cost":120.5,"notes":"temporary item from api-check"}' "$STAMP")
CODE=$(request POST /api/items -H 'Content-Type: application/json' -d "$ITEM_PAYLOAD")
check "create a valid item" 201 "$CODE"
ITEM_ID=$(extract_id)

CODE=$(request POST /api/items -H 'Content-Type: application/json' -d '{"category":"OUTFIT"}')
check "create an item with a missing name" 400 "$CODE"

CODE=$(request POST /api/items -H 'Content-Type: application/json' -d '{"name":"Top Hat","category":"HAT"}')
check "create an item with an unknown category" 400 "$CODE"
check_body "unknown category message lists the valid values" '"Category must be one of OUTFIT'

CODE=$(request POST /api/items -H 'Content-Type: application/json' -d '{"name":"Api Check Negative","category":"BAG","cost":-5}')
check "create an item with a negative cost" 400 "$CODE"

CODE=$(request POST /api/items -H 'Content-Type: application/json' -d '{"name":"Api Check Cents","category":"BAG","cost":12.345}')
check "create an item with cost 12.345" 400 "$CODE"

ITEM2_PAYLOAD=$(printf '{"name":"Api Check Jhumkas %s","category":"jewelry","cost":75}' "$STAMP")
CODE=$(request POST /api/items -H 'Content-Type: application/json' -d "$ITEM2_PAYLOAD")
check "create an item with a lowercase category" 201 "$CODE"
ITEM2_ID=$(extract_id)
check_body "lowercase category is stored uppercase" '"category":"JEWELRY"'

CODE=$(request GET /api/items)
check "list items" 200 "$CODE"
check_body "item list contains the new item" "\"name\":\"Api Check Kurta $STAMP\""
check_body "item list entries include plannedWears" '"plannedWears":'

CODE=$(request GET "/api/items?category=OUTFIT")
check "list items filtered by category OUTFIT" 200 "$CODE"

CODE=$(request GET "/api/items?category=HAT")
check "list items with an unknown category filter" 400 "$CODE"

CODE=$(request GET "/api/items/$ITEM_ID")
check "get the new item" 200 "$CODE"
check_body "new item has plannedWears 0" '"plannedWears":0'

CODE=$(request GET /api/items/00000000-0000-0000-0000-000000000000)
check "get an unknown item id" 404 "$CODE"

CODE=$(request PATCH "/api/items/$ITEM_ID" -H 'Content-Type: application/json' -d '{"color":"Forest green"}')
check "patch the item color" 200 "$CODE"
check_body "patched color is forest green" '"color":"Forest green"'

CODE=$(request PATCH "/api/items/$ITEM_ID" -H 'Content-Type: application/json' -d '{"cost":null}')
check "patch the item cost to null" 200 "$CODE"
check_body "patched cost is null" '"cost":null'

CODE=$(request PATCH "/api/items/$ITEM_ID" -H 'Content-Type: application/json' -d '{"name":"   "}')
check "patch the item name to whitespace" 400 "$CODE"

CODE=$(request DELETE "/api/items/$ITEM2_ID")
check "delete an unused item" 204 "$CODE"

CODE=$(request GET "/api/items/$ITEM2_ID")
check "get the deleted item" 404 "$CODE"
ITEM2_ID=""

# ---- Photos (routes 18-19) ----
# The second photo item reuses ITEM2_ID so cleanup removes it automatically.

CODE=$(curl -s -o "$BODY_FILE" -w '%{http_code}' -X POST "$BASE_URL/api/uploads" -F "file=@$SCRIPT_DIR/fixtures/pixel.png")
check "upload a valid png" 201 "$CODE"
PHOTO1_NAME=$(extract_photo_name)
check_body "upload response includes the photo file name" '"photoFileName":"'

CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/api/uploads/$PHOTO1_NAME")
check "serve the uploaded photo" 200 "$CODE"

CONTENT_TYPE=$(curl -s -o /dev/null -w '%{content_type}' "$BASE_URL/api/uploads/$PHOTO1_NAME")
check "served photo has content type image/png" "image/png" "$CONTENT_TYPE"

CODE=$(curl -s -o "$BODY_FILE" -w '%{http_code}' -X POST "$BASE_URL/api/uploads" -F "file=@$SCRIPT_DIR/fixtures/not-an-image.jpg")
check "upload a text file named .jpg" 400 "$CODE"
check_body "text file upload names the type rule" 'Photo must be a JPG, PNG or WebP image'

BIG_PHOTO_DIR="$(mktemp -d)"
dd if=/dev/zero of="$BIG_PHOTO_DIR/big.png" bs=1048576 count=5 2>/dev/null
printf 'x' >> "$BIG_PHOTO_DIR/big.png"
CODE=$(curl -s -o "$BODY_FILE" -w '%{http_code}' -X POST "$BASE_URL/api/uploads" -F "file=@$BIG_PHOTO_DIR/big.png")
check "upload a file over 5 MB" 400 "$CODE"
check_body "oversized upload names the 5 MB rule" 'Photo must be 5 MB or smaller'

CODE=$(curl -s -o "$BODY_FILE" -w '%{http_code}' -X POST "$BASE_URL/api/uploads" -F "notfile=hello")
check "upload with no file field" 400 "$CODE"

CODE=$(request GET "/api/uploads/..%2Fpackage.json")
check "get a path traversal file name" 404 "$CODE"

CODE=$(request GET "/api/uploads/00000000-0000-0000-0000-0000000000ff.png")
check "get an unknown uuid photo name" 404 "$CODE"

PHOTO_ITEM_PAYLOAD=$(printf '{"name":"Api Check Photo Item %s","category":"BAG","photoFileName":"%s"}' "$STAMP" "$PHOTO1_NAME")
CODE=$(request POST /api/items -H 'Content-Type: application/json' -d "$PHOTO_ITEM_PAYLOAD")
check "create an item with the uploaded photo" 201 "$CODE"
ITEM2_ID=$(extract_id)
check_body "created item stores the photo file name" "\"photoFileName\":\"$PHOTO1_NAME\""

CODE=$(request POST /api/items -H 'Content-Type: application/json' -d '{"name":"Api Check Ghost Photo","category":"BAG","photoFileName":"00000000-0000-0000-0000-0000000000ff.png"}')
check "create an item with a made-up photo" 400 "$CODE"
check_body "made-up photo message says to upload again" 'Photo not found. Upload it again.'

CODE=$(curl -s -o "$BODY_FILE" -w '%{http_code}' -X POST "$BASE_URL/api/uploads" -F "file=@$SCRIPT_DIR/fixtures/pixel.png")
check "upload a second photo" 201 "$CODE"
PHOTO2_NAME=$(extract_photo_name)

CODE=$(request PATCH "/api/items/$ITEM2_ID" -H 'Content-Type: application/json' -d "{\"photoFileName\":\"$PHOTO2_NAME\"}")
check "patch the item to the second photo" 200 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/api/uploads/$PHOTO1_NAME")
check "first photo file is gone after the patch" 404 "$CODE"

CODE=$(request PATCH "/api/items/$ITEM2_ID" -H 'Content-Type: application/json' -d '{"photoFileName":null}')
check "patch the item photo to null" 200 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/api/uploads/$PHOTO2_NAME")
check "second photo file is gone after clearing" 404 "$CODE"

CODE=$(curl -s -o "$BODY_FILE" -w '%{http_code}' -X POST "$BASE_URL/api/uploads" -F "file=@$SCRIPT_DIR/fixtures/pixel.png")
check "upload a third photo" 201 "$CODE"
PHOTO3_NAME=$(extract_photo_name)

CODE=$(request PATCH "/api/items/$ITEM2_ID" -H 'Content-Type: application/json' -d "{\"photoFileName\":\"$PHOTO3_NAME\"}")
check "patch the item to the third photo" 200 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/api/uploads/$PHOTO3_NAME")
check "third photo is served" 200 "$CODE"

CODE=$(request DELETE "/api/items/$ITEM2_ID")
check "delete the item with a photo" 204 "$CODE"
ITEM2_ID=""

CODE=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/api/uploads/$PHOTO3_NAME")
check "third photo file is gone after the item delete" 404 "$CODE"

# ---- Seed data: an item already worn at events ----

CODE=$(request GET "/api/items?q=saree")
if grep -qF '"name":"Green silk saree"' "$BODY_FILE"; then
  PASS_COUNT=$((PASS_COUNT + 1))
  printf 'PASS  find the seeded green silk saree with ?q=saree\n'
  SEED_ITEM_ID=$(extract_id)
  # Save the photo name now — later requests overwrite the response body.
  SAREE_PHOTO=$(extract_photo_name)

  CODE=$(request DELETE "/api/items/$SEED_ITEM_ID")
  check "delete an item worn at events" 409 "$CODE"
  check_body "delete 409 names where it is worn" "Worn at Priya & Arjun's Wedding Ceremony"

  CODE=$(request PATCH "/api/items/$SEED_ITEM_ID" -H 'Content-Type: application/json' -d '{"category":"JEWELRY"}')
  check "patch the category of an item worn at events" 409 "$CODE"
  check_body "category 409 counts the looks" 'This item is in 2 looks'

  if [ -n "$SAREE_PHOTO" ]; then
    PHOTO_RESPONSE=$(curl -s -o /dev/null -w '%{http_code} %{content_type}' "$BASE_URL/api/uploads/$SAREE_PHOTO")
    check "seeded saree photo serves 200 as image/jpeg" "200 image/jpeg" "$PHOTO_RESPONSE"
  else
    FAIL_COUNT=$((FAIL_COUNT + 1))
    printf 'FAIL  seeded saree photo serves 200 as image/jpeg (no photoFileName on the saree item)\n'
  fi
else
  skip "find the seeded green silk saree with ?q=saree (seed data not found)"
  skip "delete an item worn at events (no seed data)"
  skip "patch the category of an item worn at events (no seed data)"
  skip "seeded saree photo serves 200 as image/jpeg (no seed data)"
fi

# ---- Look builder (routes 11-12), built on the seed items ----

LOOK_SAREE_ID=""
LOOK_PLUM_ID=""
LOOK_JHUMKA_ID=""

CODE=$(request GET "/api/items?q=saree")
if grep -qF '"name":"Green silk saree"' "$BODY_FILE"; then
  LOOK_SAREE_ID=$(extract_id)
fi
CODE=$(request GET "/api/items?q=plum")
if grep -qF '"name":"Plum printed kurta set"' "$BODY_FILE"; then
  LOOK_PLUM_ID=$(extract_id)
fi
CODE=$(request GET "/api/items?q=jhumka")
if grep -qF '"name":"Kundan jhumkas"' "$BODY_FILE"; then
  LOOK_JHUMKA_ID=$(extract_id)
fi

if [ -n "$LOOK_SAREE_ID" ] && [ -n "$LOOK_PLUM_ID" ] && [ -n "$LOOK_JHUMKA_ID" ]; then
  # The messy circle normalizes ("College FRIENDS" -> "college friends") to
  # the seed weddings' circle, so the saree repeat warning must fire.
  LOOK_WEDDING_PAYLOAD=$(printf '{"coupleNames":"Api Check Look %s","city":"San Jose","circle":"  College   FRIENDS ","startDate":"2026-07-01","endDate":"2026-07-05","notes":"temporary look-builder wedding from api-check"}' "$STAMP")
  CODE=$(request POST /api/weddings -H 'Content-Type: application/json' -d "$LOOK_WEDDING_PAYLOAD")
  check "create the look-builder wedding with a messy circle" 201 "$CODE"
  LOOK_WEDDING_ID=$(extract_id)

  CODE=$(request POST "/api/weddings/$LOOK_WEDDING_ID/events" -H 'Content-Type: application/json' -d '{"name":"Sangeet Api Check","date":"2026-07-02","startTime":"18:00"}')
  check "create the look-builder event" 201 "$CODE"
  LOOK_EVENT_ID=$(extract_id)

  CODE=$(request POST "/api/events/$LOOK_EVENT_ID/items" -H 'Content-Type: application/json' -d "{\"itemId\":\"$LOOK_SAREE_ID\"}")
  check "add an outfit worn in the same circle" 200 "$CODE"
  check_body "warning response has warning true" '"warning":true'
  check_body "warning conflicts name the conflicting wedding" '"coupleNames":"Priya & Arjun"'
  check_body "warning message mentions the circle" 'with the same circle'

  CODE=$(request GET "/api/events/$LOOK_EVENT_ID")
  check "get the event after the warning" 200 "$CODE"
  check_body "nothing was saved after the warning" '"items":[]'

  CODE=$(request POST "/api/events/$LOOK_EVENT_ID/items" -H 'Content-Type: application/json' -d "{\"itemId\":\"$LOOK_SAREE_ID\",\"confirm\":true}")
  check "confirm the repeat warning" 201 "$CODE"

  CODE=$(request POST "/api/events/$LOOK_EVENT_ID/items" -H 'Content-Type: application/json' -d "{\"itemId\":\"$LOOK_SAREE_ID\",\"confirm\":true}")
  check "add the same item to the same event again" 409 "$CODE"
  check_body "duplicate message says already in this look" 'already in this look'

  CODE=$(request POST "/api/events/$LOOK_EVENT_ID/items" -H 'Content-Type: application/json' -d "{\"itemId\":\"$LOOK_PLUM_ID\"}")
  check "add a second outfit to the event" 409 "$CODE"
  check_body "outfit slot message names the outfit" 'already has an outfit (Green silk saree)'

  # Accessories never warn, even when worn in front of the same circle.
  CODE=$(request POST "/api/events/$LOOK_EVENT_ID/items" -H 'Content-Type: application/json' -d "{\"itemId\":\"$LOOK_JHUMKA_ID\"}")
  check "add an accessory worn in the same circle" 201 "$CODE"

  CODE=$(request POST "/api/events/00000000-0000-0000-0000-000000000000/items" -H 'Content-Type: application/json' -d "{\"itemId\":\"$LOOK_SAREE_ID\"}")
  check "add an item to an unknown event" 404 "$CODE"

  CODE=$(request POST "/api/events/$LOOK_EVENT_ID/items" -H 'Content-Type: application/json' -d '{"itemId":"00000000-0000-0000-0000-000000000000"}')
  check "add an unknown item to the event" 404 "$CODE"

  CODE=$(request POST "/api/events/$LOOK_EVENT_ID/items" -H 'Content-Type: application/json' -d '{}')
  check "add an item with a missing itemId" 400 "$CODE"

  CODE=$(request POST "/api/events/$LOOK_EVENT_ID/items" -H 'Content-Type: application/json' -d "{\"itemId\":\"$LOOK_SAREE_ID\",\"confirm\":\"yes\"}")
  check "add an item with confirm as a string" 400 "$CODE"

  CODE=$(request POST "/api/events/$LOOK_EVENT_ID/items" -H 'Content-Type: application/json' -d 'not json')
  check "add an item with a body that is not JSON" 400 "$CODE"

  CODE=$(request POST /api/weddings -H 'Content-Type: application/json' -d '{"coupleNames":"Api Check Look Work","city":"San Jose","circle":"work friends","startDate":"2026-08-01","endDate":"2026-08-03","notes":"temporary look-builder wedding from api-check"}')
  check "create a wedding with a different circle" 201 "$CODE"
  LOOK_WEDDING2_ID=$(extract_id)

  CODE=$(request POST "/api/weddings/$LOOK_WEDDING2_ID/events" -H 'Content-Type: application/json' -d '{"name":"Reception Api Check","date":"2026-08-02"}')
  check "create an event on the second wedding" 201 "$CODE"
  LOOK_EVENT2_ID=$(extract_id)

  CODE=$(request POST "/api/events/$LOOK_EVENT2_ID/items" -H 'Content-Type: application/json' -d "{\"itemId\":\"$LOOK_SAREE_ID\"}")
  check "add the outfit in a different circle" 201 "$CODE"

  CODE=$(request DELETE "/api/events/$LOOK_EVENT2_ID/items/$LOOK_SAREE_ID")
  check "remove the item from the look" 204 "$CODE"

  CODE=$(request DELETE "/api/events/$LOOK_EVENT2_ID/items/$LOOK_SAREE_ID")
  check "remove the link again" 404 "$CODE"

  CODE=$(request DELETE "/api/weddings/$LOOK_WEDDING_ID")
  check "delete the first look-builder wedding" 204 "$CODE"
  LOOK_WEDDING_ID=""

  CODE=$(request DELETE "/api/weddings/$LOOK_WEDDING2_ID")
  check "delete the second look-builder wedding" 204 "$CODE"
  LOOK_WEDDING2_ID=""
else
  skip "look-builder checks (seed items Green silk saree / Plum printed kurta set / Kundan jhumkas not found)"
fi

# ---- Stats (route 20), after all temporary data above is deleted ----

# split_stats: cut the stats body into its three lists (each key appears
# exactly once, in the fixed response order) so the greps below stay inside
# one list instead of matching the wrong one.
split_stats() {
  sed -e 's/.*"costPerWear":\[//' -e 's/\],"mostWorn".*//' "$BODY_FILE" > "$STAT_CPW_FILE"
  sed -e 's/.*"mostWorn":\[//' -e 's/\],"neverWorn".*//' "$BODY_FILE" > "$STAT_MOSTWORN_FILE"
  sed -e 's/.*"neverWorn":\[//' -e 's/\]}$//' "$BODY_FILE" > "$STAT_NEVERWORN_FILE"
}

CODE=$(request GET /api/stats)
check "get the stats" 200 "$CODE"
split_stats

CODE=$(request GET "/api/items?q=saree")
if grep -qF '"name":"Green silk saree"' "$BODY_FILE"; then
  check_list "seeded saree is in cost per wear" "$STAT_CPW_FILE" '"name":"Green silk saree"'
  check_list "seeded saree shows 2 planned wears at 90 per wear" "$STAT_CPW_FILE" '"plannedWears":2,"costPerWear":90}'
  check_not_in_list "seeded saree is not in never worn" "$STAT_NEVERWORN_FILE" '"name":"Green silk saree"'
else
  skip "seeded saree stats checks (seed data not found)"
fi

CODE=$(request GET "/api/items?q=plum")
if grep -qF '"name":"Plum printed kurta set"' "$BODY_FILE"; then
  check_list "seeded plum kurta set is in never worn" "$STAT_NEVERWORN_FILE" '"name":"Plum printed kurta set"'
else
  skip "seeded plum kurta set is in never worn (seed data not found)"
fi

CODE=$(request GET "/api/items?q=heels")
if grep -qF '"name":"Champagne satin heels"' "$BODY_FILE"; then
  check_list "seeded champagne heels are in never worn" "$STAT_NEVERWORN_FILE" '"name":"Champagne satin heels"'
else
  skip "seeded champagne heels are in never worn (seed data not found)"
fi

# A temporary item with no cost starts unworn; linking it to a seed event
# gives it 1 planned wear and moves it out of never worn.
STATS_ITEM_NAME=$(printf 'Api Check Stats No-Cost %s' "$STAMP")
STATS_ITEM_PAYLOAD=$(printf '{"name":"Api Check Stats No-Cost %s","category":"OTHER"}' "$STAMP")
CODE=$(request POST /api/items -H 'Content-Type: application/json' -d "$STATS_ITEM_PAYLOAD")
check "create a temporary item with no cost" 201 "$CODE"
STATS_ITEM_ID=$(extract_id)

CODE=$(request GET /api/stats)
check "get the stats with the unworn temporary item" 200 "$CODE"
split_stats

check_list "no-cost item appears in never worn" "$STAT_NEVERWORN_FILE" "\"name\":\"$STATS_ITEM_NAME\""
check_not_in_list "no-cost item is not in cost per wear" "$STAT_CPW_FILE" "Api Check Stats No-Cost"

# A seed event to link the item to: the first event of the first seed wedding.
SEED_EVENT_ID=""
CODE=$(request GET /api/weddings)
SEED_WEDDING_ID=$(grep -oE '"id":"[^"]*","coupleNames":"Priya & Arjun"' "$BODY_FILE" | head -n 1 | cut -d '"' -f 4)
if [ -n "$SEED_WEDDING_ID" ]; then
  CODE=$(request GET "/api/weddings/$SEED_WEDDING_ID")
  check "get the seed wedding for the stats link" 200 "$CODE"
  SEED_EVENT_ID=$(sed -n 's/.*"events":\[{"id":"\([^"]*\)".*/\1/p' "$BODY_FILE")
  check_body "seed wedding events include the outfit Green silk saree" '"name":"Green silk saree","category":"OUTFIT"'
  check_body "seed wedding event items are the look shape" '"items":[{"id":"'
fi

if [ -n "$SEED_EVENT_ID" ]; then
  CODE=$(request POST "/api/events/$SEED_EVENT_ID/items" -H 'Content-Type: application/json' -d "{\"itemId\":\"$STATS_ITEM_ID\"}")
  check "link the no-cost item to a seed event" 201 "$CODE"
  STATS_EVENT_ID="$SEED_EVENT_ID"

  CODE=$(request GET /api/stats)
  check "get the stats after the link" 200 "$CODE"
  split_stats

  check_list "linked item appears in most worn" "$STAT_MOSTWORN_FILE" "\"name\":\"$STATS_ITEM_NAME\""
  check_list "linked item shows plannedWears 1" "$STAT_MOSTWORN_FILE" "\"cost\":null,\"photoFileName\":null,\"plannedWears\":1}"
  check_not_in_list "linked item left never worn" "$STAT_NEVERWORN_FILE" "Api Check Stats No-Cost"

  CODE=$(request DELETE "/api/events/$SEED_EVENT_ID/items/$STATS_ITEM_ID")
  check "remove the link from the seed event" 204 "$CODE"
  STATS_EVENT_ID=""
else
  skip "link the no-cost item to a seed event (seed data not found)"
  skip "linked item appears in most worn (no seed data)"
  skip "linked item shows plannedWears 1 (no seed data)"
  skip "linked item left never worn (no seed data)"
  skip "remove the link from the seed event (no seed data)"
fi

CODE=$(request DELETE "/api/items/$STATS_ITEM_ID")
check "delete the temporary stats item" 204 "$CODE"
STATS_ITEM_ID=""

printf '\n%d passed, %d failed, %d skipped\n' "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT"
if [ "$FAIL_COUNT" -gt 0 ]; then
  exit 1
fi
