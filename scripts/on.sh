#!/bin/sh
# scripts/on.sh <script> [args]: runs one of these scripts on the Sprite.
f="$1"; shift
fly sprites exec -o "${O:-rohan-gaikwad-940}" -s granny-purl --no-stdin -- sh -lc "cd granny-purl && sh scripts/$f.sh $*"
