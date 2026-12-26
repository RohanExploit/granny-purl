#!/bin/sh
# Starts Granny on a Sprite. Makes a passphrase the first time and keeps it on the Sprite only.
cd "$(dirname "$0")/.." || exit 1
umask 077
mkdir -p data
[ -s data/passphrase ] || node -e "process.stdout.write(require('crypto').randomBytes(9).toString('base64url'))" > data/passphrase
GRANNY_PASSPHRASE="$(cat data/passphrase)" exec node src/server.js
