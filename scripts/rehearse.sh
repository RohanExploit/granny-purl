#!/bin/sh
exec node scripts/rehearse.js "$1" 2>&1 | grep --line-buffered -v '^thought'
