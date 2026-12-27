#!/bin/sh
# Run on the Sprite: what it offers for schedules and checkpoints, and how it is doing.
sprite-env --help 2>&1 | head -40
sprite-env automations --help 2>&1 | head -25
curl -s localhost:8080/api/health; echo; ls data | grep -v passphrase | grep -v secret
