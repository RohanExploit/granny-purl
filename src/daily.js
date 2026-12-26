// The scheduled job. It asks the running server to knit, so only one process writes the log.
import fs from 'node:fs';
import path from 'node:path';
const secret = fs.readFileSync(path.join(process.env.GRANNY_DATA || 'data', 'secret'), 'utf8').trim();
const res = await fetch(`http://127.0.0.1:${process.env.PORT || 8080}/api/daily`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-granny-secret': secret }, body: '{}' });
console.log(res.status, await res.text());
process.exit(res.ok ? 0 : 1);
