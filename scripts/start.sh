#!/bin/sh
# Starts Granny on a Sprite. Makes a passphrase the first time and keeps it on the Sprite only.
cd "$(dirname "$0")/.." || exit 1
umask 077
mkdir -p data
[ -s data/passphrase ] || node -e "process.stdout.write(require('crypto').randomBytes(9).toString('base64url'))" > data/passphrase
[ -s "$HOME/models/granny.gguf" ] && export GRANNY_MODEL_FILE="$HOME/models/granny.gguf"
[ -s data/repos ] && export GRANNY_REPOS="$(cat data/repos)"
# data/owner holds a first name. With it, the public page shows the sweater made of public repositories.
[ -s data/owner ] && export GRANNY_SHOW=yes GRANNY_OWNER="$(cat data/owner)"
export GRANNY_LOG=yes
GRANNY_PASSPHRASE="$(cat data/passphrase)" exec node src/server.js
