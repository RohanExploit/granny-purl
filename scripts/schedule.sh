#!/bin/sh
# Run on the Sprite: knit every day at 03:30 UTC (9:00 AM in India), then go back to sleep.
sprite-env automation create knit --cron '30 3 * * *' --exec --timeout 600 --after sleep_if_woken -- /bin/sh -lc 'cd $HOME/granny-purl && node src/daily.js'
sprite-env automation list
