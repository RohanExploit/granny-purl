#!/bin/sh
# Run on the Sprite: one sitting now, with what she did and how long each thought took.
start=$(date +%s); before=$(wc -c < /.sprite/logs/services/http.log)
node src/daily.js; echo "sitting took $(( $(date +%s) - start ))s"
tail -c +"$before" /.sprite/logs/services/http.log | cut -c1-900
free -m | sed -n 2p
