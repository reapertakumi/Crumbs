#!/usr/bin/env bash
# Restore drill: proves a backup can really be restored, without touching your
# live Crumbs. It unpacks a backup into a throwaway folder and starts a second
# Crumbs on port 9199 using that copy. Sign in there and look around; when you
# are done, press Enter and the test copy is removed.
#
# Run it on the Pi, in the folder with docker-compose.yml:
#   bash scripts/restore-drill.sh                      # newest backup
#   bash scripts/restore-drill.sh data/backups/crumbs-2026-12-01-030000.zip
#
# Needs: docker, unzip, curl. The database key is read from .env (CRUMBS_DB_KEY);
# without one you type it on the Unlock page of the test copy.
set -euo pipefail

PORT="${DRILL_PORT:-9199}"
NAME="crumbs-restore-drill"
IMAGE="${DRILL_IMAGE:-ghcr.io/reapertakumi/crumbs:latest}"

backup="${1:-}"
if [[ -z "$backup" ]]; then
  backup="$(ls -1t data/backups/crumbs-*.zip 2>/dev/null | head -n 1 || true)"
fi
if [[ -z "$backup" || ! -f "$backup" ]]; then
  echo "No backup found. Give the path to one: bash scripts/restore-drill.sh data/backups/crumbs-....zip" >&2
  exit 1
fi
for tool in docker unzip curl; do
  command -v "$tool" >/dev/null || { echo "Missing: $tool (sudo apt install $tool)" >&2; exit 1; }
done

work="$(mktemp -d /tmp/crumbs-drill.XXXXXX)"
cleanup() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

echo "Backup:  $backup ($(du -h "$backup" | cut -f1))"
unzip -q "$backup" -d "$work/data"

# What the backup holds.
missing=0
for f in crumbs.db crumbs.db.salt; do
  if [[ ! -s "$work/data/$f" ]]; then echo "  MISSING: $f" >&2; missing=1; fi
done
[[ $missing -eq 0 ]] || { echo "This backup is incomplete." >&2; exit 1; }
imgs=$(find "$work/data/img" -type f 2>/dev/null | wc -l | tr -d ' ')
avatars=$(find "$work/data/avatars" -type f 2>/dev/null | wc -l | tr -d ' ')
echo "Inside:  database + salt, $imgs pictures (thumbnails and favicons), $avatars profile photos"

key=""
if [[ -f .env ]]; then
  key="$(grep -E '^CRUMBS_DB_KEY=' .env | head -n 1 | cut -d= -f2- || true)"
fi

docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" \
  -p "$PORT:9099" \
  -e HTTPS_ADDR=off \
  -e CRUMBS_DB_KEY="$key" \
  -v "$work/data:/data" \
  "$IMAGE" >/dev/null

# Wait for it to answer.
state=""
for _ in $(seq 1 30); do
  state="$(curl -fsS "http://localhost:$PORT/api/state" 2>/dev/null || true)"
  [[ -n "$state" ]] && break
  sleep 1
done
if [[ -z "$state" ]]; then
  echo "The test copy did not start. Its log:" >&2
  docker logs "$NAME" >&2 || true
  exit 1
fi

if grep -q '"locked":true' <<<"$state"; then
  if [[ -n "$key" ]]; then
    echo "RESULT: the key in .env does NOT open this backup. Check which key it was made with." >&2
    exit 1
  fi
  echo "The test copy is locked: open it and type your database key on the Unlock page."
else
  echo "RESULT: the backup opened with your key."
fi

host="$(hostname -I 2>/dev/null | awk '{print $1}')"
echo
echo "Open  http://${host:-localhost}:$PORT  and sign in with your usual account."
echo "Check that your crumbs, folders, tags and pictures are all there."
echo "Your live Crumbs is not touched. Changes in the test copy are thrown away."
echo
read -r -p "Press Enter to stop the test copy and delete it... " _
echo "Done. Nothing was kept."
