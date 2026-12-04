#!/usr/bin/env bash
# Smoke test for the document and sharing API. Needs a running server.
#   BASE=http://localhost:3101 bash scripts/smoke-api.sh
# Exits non-zero on the first failed check.
set -u
BASE="${BASE:-http://localhost:3101}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
PASS=0
FAIL=0

# check <label> <expected-status> <jar|-> <method> <path> [json-body]
# Response body is left in $TMP/body for follow-up assertions.
check() {
  local label="$1" want="$2" jar="$3" method="$4" path="$5" body="${6:-}"
  local args=(-s -o "$TMP/body" -w '%{http_code}' -X "$method" "$BASE$path")
  [ "$jar" != "-" ] && args+=(-b "$TMP/$jar")
  [ -n "$body" ] && args+=(-H 'Content-Type: application/json' -d "$body")
  local got
  got="$(curl "${args[@]}")"
  if [ "$got" = "$want" ]; then
    PASS=$((PASS + 1)); echo "ok   $label ($got)"
  else
    FAIL=$((FAIL + 1)); echo "FAIL $label: want $want got $got: $(head -c 200 "$TMP/body")"
  fi
}

login() { # login <jar> <userId>
  curl -s -o /dev/null -c "$TMP/$1" -X POST "$BASE/api/session" \
    -H 'Content-Type: application/json' -d "{\"userId\":\"$2\"}"
}
json() { python3 -c "import json,sys; d=json.load(open('$TMP/body')); print($1)"; }

echo "== session =="
check "users list is public" 200 - GET /api/users
check "me without cookie" 401 - GET /api/me
check "documents without cookie" 401 - GET /api/documents
check "login with unknown user" 400 - POST /api/session '{"userId":"nobody"}'
check "login with bad json" 400 - POST /api/session 'not json'
login alice u_alice; login bob u_bob; login carol u_carol
check "me as alice" 200 alice GET /api/me
got="$(curl -s -o /dev/null -w '%{http_code}' -H 'Cookie: ajaia_session=u_alice.forgedsignature' "$BASE/api/me")"
if [ "$got" = "401" ]; then PASS=$((PASS + 1)); echo "ok   forged cookie is rejected (401)"; else FAIL=$((FAIL + 1)); echo "FAIL forged cookie: got $got"; fi

echo "== create / rename / save =="
check "alice creates a document" 201 alice POST /api/documents '{}'
ID="$(json "d['id']")"
[ "$(json "d['title']")" = "Untitled document" ] && echo "ok   default title" || { FAIL=$((FAIL+1)); echo "FAIL default title"; }
check "empty title is rejected" 400 alice PATCH "/api/documents/$ID" '{"title":"   "}'
check "empty patch is rejected" 400 alice PATCH "/api/documents/$ID" '{}'
check "rename" 200 alice PATCH "/api/documents/$ID" '{"title":"  Q4 plan  "}'
[ "$(json "d['title']")" = "Q4 plan" ] && echo "ok   title trimmed" || { FAIL=$((FAIL+1)); echo "FAIL title trimmed"; }
check "save content" 200 alice PATCH "/api/documents/$ID" '{"content":"<h1>Hi</h1><p><strong>bold</strong></p>"}'
check "reopen keeps content" 200 alice GET "/api/documents/$ID"
[ "$(json "d['content']")" = "<h1>Hi</h1><p><strong>bold</strong></p>" ] && echo "ok   content persisted" || { FAIL=$((FAIL+1)); echo "FAIL content persisted"; }
check "unknown document" 404 alice GET /api/documents/does-not-exist

echo "== sharing =="
check "bob cannot see it before sharing (404)" 404 bob GET "/api/documents/$ID"
check "share to self is rejected" 400 alice POST "/api/documents/$ID/shares" '{"email":"alice@ajaia.test","role":"viewer"}'
check "share to unknown email" 404 alice POST "/api/documents/$ID/shares" '{"email":"ghost@nowhere.test","role":"viewer"}'
check "share with bad role" 400 alice POST "/api/documents/$ID/shares" '{"email":"bob@ajaia.test","role":"admin"}'
check "share with bad email" 400 alice POST "/api/documents/$ID/shares" '{"email":"nope","role":"viewer"}'
check "share to bob as viewer" 200 alice POST "/api/documents/$ID/shares" '{"email":"Bob@Ajaia.test","role":"viewer"}'
check "bob reads (200)" 200 bob GET "/api/documents/$ID"
[ "$(json "d['role']")" = "viewer" ] && echo "ok   bob role is viewer" || { FAIL=$((FAIL+1)); echo "FAIL bob role"; }
[ "$(json "len(d['shares'])")" = "0" ] && echo "ok   shares hidden from non-owner" || { FAIL=$((FAIL+1)); echo "FAIL shares hidden"; }
check "bob PATCH is forbidden (403)" 403 bob PATCH "/api/documents/$ID" '{"title":"hacked"}'
check "bob DELETE is forbidden (403)" 403 bob DELETE "/api/documents/$ID"
check "bob cannot share (403)" 403 bob POST "/api/documents/$ID/shares" '{"email":"carol@ajaia.test","role":"viewer"}'
check "carol cannot see it (404)" 404 carol GET "/api/documents/$ID"
check "alice sees owned + bob's share" 200 alice GET "/api/documents/$ID"
[ "$(json "d['shares'][0]['user']['email']")" = "bob@ajaia.test" ] && echo "ok   owner sees shares" || { FAIL=$((FAIL+1)); echo "FAIL owner sees shares"; }
check "bob list has it under shared" 200 bob GET /api/documents
[ "$(json "[x['id'] for x in d['shared']].count('$ID')")" = "1" ] && echo "ok   listed as shared" || { FAIL=$((FAIL+1)); echo "FAIL listed as shared"; }
[ "$(json "[x['id'] for x in d['owned']].count('$ID')")" = "0" ] && echo "ok   not listed as owned" || { FAIL=$((FAIL+1)); echo "FAIL not listed as owned"; }
check "export as owner" 200 alice GET "/api/documents/$ID/export"
[ "$(cat "$TMP/body")" = "$(printf '# Hi\n\n**bold**')" ] && echo "ok   export body is markdown" || { FAIL=$((FAIL+1)); echo "FAIL export body: $(head -c 120 "$TMP/body")"; }
check "export docx as owner" 200 alice GET "/api/documents/$ID/export?format=docx"
python3 -c "b=open('$TMP/body','rb').read(); assert b[:2]==b'PK' and len(b)>1000" && echo "ok   export docx has PK header" || { FAIL=$((FAIL+1)); echo "FAIL export docx"; }
check "export invalid format rejected" 400 alice GET "/api/documents/$ID/export?format=rtf"
check "export as viewer" 200 bob GET "/api/documents/$ID/export"
check "export without login" 401 - GET "/api/documents/$ID/export"
check "export without access" 404 carol GET "/api/documents/$ID/export"
check "upgrade bob to editor" 200 alice POST "/api/documents/$ID/shares" '{"email":"bob@ajaia.test","role":"editor"}'
[ "$(json "len(d)")" = "1" ] && echo "ok   upsert keeps one share row" || { FAIL=$((FAIL+1)); echo "FAIL upsert"; }
check "bob can now edit" 200 bob PATCH "/api/documents/$ID" '{"content":"<p>bob was here</p>"}'
check "revoke bob" 200 alice DELETE "/api/documents/$ID/shares/u_bob"
check "bob lost access (404)" 404 bob GET "/api/documents/$ID"

echo "== general access (link) =="
check "document starts restricted" 200 alice GET "/api/documents/$ID"
[ "$(json "d['generalAccess']")" = "restricted" ] && echo "ok   generalAccess is restricted by default" || { FAIL=$((FAIL+1)); echo "FAIL default generalAccess"; }
check "carol without link: 404" 404 carol GET "/api/documents/$ID"
check "access without login" 401 - PUT "/api/documents/$ID/access" '{"access":"viewer"}'
check "bad access value" 400 alice PUT "/api/documents/$ID/access" '{"access":"admin"}'
check "non-owner cannot change access" 404 carol PUT "/api/documents/$ID/access" '{"access":"viewer"}'
check "owner sets link to viewer" 200 alice PUT "/api/documents/$ID/access" '{"access":"viewer"}'
[ "$(json "d['generalAccess']")" = "viewer" ] && echo "ok   response carries generalAccess" || { FAIL=$((FAIL+1)); echo "FAIL generalAccess in response"; }
check "carol reads through the link" 200 carol GET "/api/documents/$ID"
[ "$(json "d['role'] + ' ' + str(d['viaLink'])")" = "viewer True" ] && echo "ok   carol is viewer via link" || { FAIL=$((FAIL+1)); echo "FAIL carol role: $(head -c 120 "$TMP/body")"; }
check "carol list after opening the link" 200 carol GET /api/documents
[ "$(json "[(x['via'], x['role']) for x in d['shared'] if x['id']=='$ID']")" = "[('link', 'viewer')]" ] && echo "ok   link document is under Shared with me (via link)" || { FAIL=$((FAIL+1)); echo "FAIL link document in list: $(head -c 200 "$TMP/body")"; }
check "link viewer cannot write" 403 carol PATCH "/api/documents/$ID" '{"content":"<p>nope</p>"}'
check "link viewer cannot change access" 403 carol PUT "/api/documents/$ID/access" '{"access":"editor"}'
check "link viewer can export" 200 carol GET "/api/documents/$ID/export"
check "owner sets link to editor" 200 alice PUT "/api/documents/$ID/access" '{"access":"editor"}'
check "link editor can write" 200 carol PATCH "/api/documents/$ID" '{"content":"<p>carol via link</p>"}'
check "link editor cannot share" 403 carol POST "/api/documents/$ID/shares" '{"email":"bob@ajaia.test","role":"viewer"}'
check "link editor cannot delete" 403 carol DELETE "/api/documents/$ID"
check "owner restricts again" 200 alice PUT "/api/documents/$ID/access" '{"access":"restricted"}'
check "carol list after restrict" 200 carol GET /api/documents
[ "$(json "[x['id'] for x in d['shared']].count('$ID')")" = "0" ] && echo "ok   restricted document leaves Shared with me" || { FAIL=$((FAIL+1)); echo "FAIL still listed after restrict"; }
check "carol locked out again (404)" 404 carol GET "/api/documents/$ID"
check "carol cannot write after restrict (404)" 404 carol PATCH "/api/documents/$ID" '{"content":"<p>x</p>"}'

echo "== stars & trash =="
check "star document" 200 alice PUT "/api/documents/$ID/star" '{"starred":true}'
check "list stars" 200 alice GET /api/stars
[ "$(json "'$ID' in d['documentIds']")" = "True" ] && echo "ok   starred document listed" || { FAIL=$((FAIL+1)); echo "FAIL starred listed"; }
check "unstar document" 200 alice DELETE "/api/documents/$ID/star"

echo "== delete & trash =="
check "owner soft deletes" 204 alice DELETE "/api/documents/$ID"
check "gone after soft delete" 404 alice GET "/api/documents/$ID"
check "listed in trash" 200 alice GET /api/trash
[ "$(json "[x['id'] for x in d['documents']].count('$ID')")" = "1" ] && echo "ok   present in trash" || { FAIL=$((FAIL+1)); echo "FAIL in trash"; }
check "restore from trash" 200 alice POST "/api/documents/$ID/restore-from-trash"
check "accessible after restore" 200 alice GET "/api/documents/$ID"
check "owner permanent delete" 204 alice DELETE "/api/documents/$ID?permanent=1"
check "gone permanently" 404 alice GET "/api/documents/$ID"
check "nonexistent permanent delete clean" 404 alice POST "/api/documents/$ID/restore-from-trash"

echo "== logout =="
check "logout" 204 alice DELETE /api/session

echo
echo "passed: $PASS  failed: $FAIL"
[ "$FAIL" -eq 0 ]
