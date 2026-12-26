// Packs the visitor demo into one HTML file that opens without a server.
import fs from 'node:fs';
import path from 'node:path';
const dir = new URL('../public/', import.meta.url).pathname;
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const wrap = (file) => {
  const names = [];
  const code = read(file)
    .replace(/^import \{([^}]+)\} from '\.\/([a-z-]+)\.js';$/gm, (_, list, from) => `const {${list}} = M[${JSON.stringify(from)}];`)
    .replace(/^export (const|function) ([A-Za-z_$]+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
  if (/^(import|export) /m.test(code)) throw new Error(`Could not pack ${file}`);
  return `M[${JSON.stringify(file.replace('.js', ''))}] = (() => {\n${code}\nreturn { ${names.join(', ')} };\n})();`;
};
const js = `const M = {};\n${['motifs.js', 'knit.js', 'lines.js', 'granny.js', 'local.js', 'demo.js', 'app.js'].map(wrap).join('\n')}`;
const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${read('style.css')}</style>`)
  .replace('<script type="module" src="app.js"></script>', () => `<script type="module">\n${js.replaceAll('</script', '<\\/script')}\n</script>`);
const out = process.argv[2] || 'granny-purl-demo.html';
fs.writeFileSync(out, html);
console.log(out, html.length);
