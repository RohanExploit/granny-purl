#!/bin/sh
# Puts Granny on a Sprite. Run it on a machine where `fly auth login` is done.
# Usage: scripts/deploy.sh <fly-org> [sprite-name]
set -eu
org="$1"; name="${2:-granny-purl}"
cd "$(dirname "$0")/.."
fly sprites list -o "$org" | grep -qw "$name" || fly sprites create -o "$org" --skip-console "$name"
tar czf /tmp/granny.tgz package.json LICENSE README.md public src scripts
fly sprites exec -o "$org" -s "$name" --no-stdin --file /tmp/granny.tgz:/tmp/granny.tgz -- sh -lc '
set -e
mkdir -p "$HOME/granny-purl"
tar xzf /tmp/granny.tgz -C "$HOME/granny-purl"
node --version
start="$HOME/granny-purl/scripts/start.sh"
# The address of a Sprite serves the service called "http" on port 8080.
sprite-env services create http --port 8080 --protocol http --restart always -- /bin/sh "$start"
sprite-env services restart http
sleep 3
curl -sS http://127.0.0.1:8080/api/health'
echo
fly sprites info -o "$org" -s "$name" | grep -i url || true
