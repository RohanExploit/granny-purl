#!/bin/sh
# Run on the Sprite: set-repos.sh you/app,you/site   The list Granny starts with.
mkdir -p data && printf %s "$1" > data/repos && sprite-env services restart http >/dev/null && sleep 2 && echo "reading: $1"
