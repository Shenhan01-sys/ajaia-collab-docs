#!/usr/bin/env bash
# Collaboration API smoke test. BASE defaults to localhost:3103.
set -u
BASE="${BASE:-http://localhost:3103}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
PASS=0; FAIL=0; SKIP=0; CODE=""
request() {
  local jar="$1" method="$2" path="$3" body="${4:-}"
  local args=(-sS -o "$TMP/body" -w '%{http_code}' -X "$method" -b "$TMP/$jar" "$BASE$path")
  [ -n "$body" ] && args+=(-H 'Content-Type: application/json' -d "$body")
  CODE="$(curl "${args[@]}")" || CODE="000"
}
check() {
  local label="$1" expected="$2"; shift 2
  request "$@"
  if [ "$CODE" = "$expected" ]; then PASS=$((PASS+1)); echo "ok   $label ($CODE)"
  else FAIL=$((FAIL+1)); echo "FAIL $label: want $expected got $CODE: $(head -c 200 "$TMP/body" 2>/dev/null)"; fi
}
assert_json() {
  local label="$1" expression="$2"
  if python3 -c "import json,sys; d=json.load(open(sys.argv[1])); assert $expression" "$TMP/body" 2>/dev/null; then
    PASS=$((PASS+1)); echo "ok   $label"
  else FAIL=$((FAIL+1)); echo "FAIL $label: $(head -c 200 "$TMP/body")"; fi
}
json() { python3 -c "import json,sys; d=json.load(open(sys.argv[1])); print($1)" "$TMP/body" 2>/dev/null || true; }
skip() { SKIP=$((SKIP+1)); echo "SKIP $1 (endpoint unavailable)"; }
missing_route() { [ "$CODE" = 404 ] && ! python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); assert isinstance(d,dict) and "error" in d' "$TMP/body" 2>/dev/null; }
for user in alice bob carol; do
  code="$(curl -sS -o "$TMP/body" -w '%{http_code}' -c "$TMP/$user" -X POST "$BASE/api/session" -H 'Content-Type: application/json' -d "{\"userId\":\"u_$user\"}")" || code=000
  if [ "$code" = 200 ]; then PASS=$((PASS+1)); echo "ok   login $user"; else FAIL=$((FAIL+1)); echo "FAIL login $user ($code)"; fi
done
check 'create shared document' 201 alice POST /api/documents '{"title":"Collaboration smoke test"}'
ID="$(json "d['id']")"
if [ -z "$ID" ]; then echo "Cannot continue without a document ID"; echo "passed: $PASS  failed: $FAIL  skipped: $SKIP"; exit 1; fi
DOC="/api/documents/$ID"
check 'share with Bob viewer' 200 alice POST "$DOC/shares" '{"email":"bob@ajaia.test","role":"viewer"}'
check 'share with Carol editor' 200 alice POST "$DOC/shares" '{"email":"carol@ajaia.test","role":"editor"}'
check 'create private document' 201 alice POST /api/documents '{"title":"Private smoke test"}'
PRIVATE="$(json "d['id']")"

echo '== comments =='
request alice GET "$DOC/comments"
if missing_route; then skip 'comments'; else
  check 'comments endpoint available' 200 alice GET "$DOC/comments"
  check 'Alice comments' 201 alice POST "$DOC/comments" '{"body":"Alice comment"}'
  ALICE_COMMENT="$(json "d['id']")"
  check 'Bob comments with quote' 201 bob POST "$DOC/comments" '{"body":"Bob comment","quote":"selected text"}'
  BOB_COMMENT="$(json "d['id']")"
  assert_json 'quote preserved' "d['quote'] == 'selected text'"
  check 'Alice lists comments' 200 alice GET "$DOC/comments"
  assert_json 'Alice sees Bob comment' "any(c['id'] == '$BOB_COMMENT' and c['author']['id'] == 'u_bob' for c in d)"
  check 'viewer cannot resolve others comments' 403 bob PATCH "$DOC/comments/$ALICE_COMMENT" '{"resolved":true}'
  check 'owner resolves' 200 alice PATCH "$DOC/comments/$BOB_COMMENT" '{"resolved":true}'
  assert_json 'resolved persisted' "d['resolved'] is True"
  check 'editor cannot delete others comments' 403 carol DELETE "$DOC/comments/$BOB_COMMENT"
  check 'owner deletes comment' 204 alice DELETE "$DOC/comments/$BOB_COMMENT"
  check 'no document access returns 404' 404 bob GET "/api/documents/$PRIVATE/comments"
fi

echo '== versions and conflicts =='
check 'Alice saves first' 200 alice PATCH "$DOC" '{"content":"<p>Alice first</p>"}'
STALE="$(json "d['updatedAt']")"
sleep 0.02
check 'Alice saves second' 200 alice PATCH "$DOC" '{"content":"<p>Alice second</p>"}'
check 'Carol saves' 200 carol PATCH "$DOC" '{"content":"<p>Carol</p>"}'
check 'stale save rejected' 409 alice PATCH "$DOC" "{\"content\":\"<p>stale</p>\",\"baseUpdatedAt\":\"$STALE\"}"
request alice GET "$DOC/versions"
if missing_route; then skip 'versions'; else
  check 'list versions' 200 alice GET "$DOC/versions"
  assert_json 'versions include both authors' "len(d) >= 2 and {'u_alice','u_carol'}.issubset({v['author']['id'] for v in d})"
  VERSION="$(json "next(v['id'] for v in reversed(d) if v['author']['id'] == 'u_alice')")"
  check 'viewer cannot list versions' 403 bob GET "$DOC/versions"
  check 'fetch older version' 200 alice GET "$DOC/versions/$VERSION"
  OLD_CONTENT="$(json "d['content']")"
  check 'restore older version' 200 alice POST "$DOC/versions/$VERSION/restore"
  assert_json 'restore returns old content' "d['content'] == $(python3 -c 'import json,sys; print(json.dumps(sys.argv[1]))' "$OLD_CONTENT")"
fi

echo '== presence =='
request alice POST "$DOC/presence"
if missing_route; then skip 'presence'; else
  check 'Alice heartbeat' 200 alice POST "$DOC/presence"
  check 'Bob heartbeat' 200 bob POST "$DOC/presence"
  assert_json 'both users are active' "{'u_alice','u_bob'}.issubset({u['id'] for u in d['active']})"
  PRESENCE_UPDATED="$(json "d['updatedAt']")"
  check 'load document updatedAt' 200 alice GET "$DOC"
  assert_json 'presence updatedAt matches document' "d['updatedAt'] == '$PRESENCE_UPDATED'"
  check 'Bob leaves' 204 bob DELETE "$DOC/presence"
  check 'Alice heartbeat after Bob leaves' 200 alice POST "$DOC/presence"
  assert_json 'Bob absent' "all(u['id'] != 'u_bob' for u in d['active'])"
fi
check 'delete test document' 204 alice DELETE "$DOC?permanent=1"
[ -n "$PRIVATE" ] && check 'delete private test document' 204 alice DELETE "/api/documents/$PRIVATE?permanent=1"
echo "passed: $PASS  failed: $FAIL  skipped: $SKIP"
[ "$FAIL" -eq 0 ]
