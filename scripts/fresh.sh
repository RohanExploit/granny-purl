#!/bin/sh
# Run on the Sprite: put the sweater in the drawer (nothing is deleted) and start a new one.
[ -s data/sweater.json ] && mv data/sweater.json "data/sweater-$(date +%Y%m%d-%H%M%S).json"
sprite-env services restart http >/dev/null && sleep 2 && echo "a bare sweater"
