#!/usr/bin/env bash
# Smoke checks for the weddings CRUD routes (routes 1-5) and the events CRUD
# routes (routes 6-10).
# Usage: scripts/api-check.sh [base-url]  (default: http://localhost:3000)

set -u

BASE_URL="${1:-http://localhost:3000}"
STAMP="$(date +%s)"
WEDDING_ID=""
EVENT_ID=""
WEDDING_DELETED=0
PASS_COUNT=0
FAIL_COUNT=0
BODY_FILE="$(mktemp)"

cleanup() {
  if [ -n "$WEDDING_ID" ] && [ "$WEDDING_DELETED" != "1" ]; then
    curl -s -o /dev/null -X DELETE "$BASE_URL/api/weddings/$WEDDING_ID"
  fi
  rm -f "$BODY_FILE"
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

extract_id() {
  grep -o '"id":"[^"]*"' "$BODY_FILE" | head -n 1 | cut -d '"' -f 4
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

printf '\n%d passed, %d failed\n' "$PASS_COUNT" "$FAIL_COUNT"
if [ "$FAIL_COUNT" -gt 0 ]; then
  exit 1
fi
