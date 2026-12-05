#!/usr/bin/env bash
# Smoke checks for the weddings CRUD routes (routes 1-5).
# Usage: scripts/api-check.sh [base-url]  (default: http://localhost:3000)

set -u

BASE_URL="${1:-http://localhost:3000}"
STAMP="$(date +%s)"
WEDDING_ID=""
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

CODE=$(request DELETE "/api/weddings/$WEDDING_ID")
check "delete the new wedding" 204 "$CODE"
WEDDING_DELETED=1

CODE=$(request GET "/api/weddings/$WEDDING_ID")
check "get the deleted wedding again" 404 "$CODE"

printf '\n%d passed, %d failed\n' "$PASS_COUNT" "$FAIL_COUNT"
if [ "$FAIL_COUNT" -gt 0 ]; then
  exit 1
fi
