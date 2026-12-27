#!/bin/sh
# Run on the Sprite: its size, and the owner's public repositories with open work (read-only).
nproc; free -m | sed -n 2p; df -h "$HOME" | tail -1
U=$(sprite-env connectors find github | grep -oE 'https?://[^ ",]+/v1/gateway/[^ ",]+' | head -1)
sprite-env connectors find github | head -12
echo "gateway found: ${U:+yes}"
curl -sS "$U/user/repos?visibility=public&affiliation=owner&per_page=100&sort=pushed" | node -e '
let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s);if(!Array.isArray(r))return console.log(s.slice(0,300));
console.log(r.length,"public");for(const x of r.filter(x=>x.open_issues_count>0||!x.fork).slice(0,30))console.log(x.name,x.fork?"fork":"",x.open_issues_count,x.pushed_at.slice(0,10))})'
