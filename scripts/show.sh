#!/bin/sh
# Run on the Sprite: show.sh Name   Lets visitors see the sweater made of public repositories. show.sh off   Hides it.
if [ "$1" = off ]; then : > data/owner; else printf %s "$1" > data/owner; fi
sprite-env services restart http >/dev/null && sleep 2
curl -s localhost:8080/api/showing | cut -c1-2500; echo
