// Builds dist/index.html (the whole app in one page) and dist/worker.js (Cloudflare Worker).
// Usage: node scripts/build.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const parts = readdirSync(new URL('src/', root)).sort();

const html = parts.filter((f) => f.endsWith('.html')).map((f) => read('src/' + f)).join('');
const js = parts.filter((f) => f.endsWith('.js')).map((f) => read('src/' + f)).join('');
const page = html + '<script>\n' + js + '</script>\n</body>\n</html>\n';

const og = readFileSync(new URL('scripts/og.jpg', root)).toString('base64');
const worker = read('scripts/worker.template.js').replace('__HTML__', () => JSON.stringify(page)).replace('__OG__', () => og);

mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/index.html', root), page);
writeFileSync(new URL('dist/worker.js', root), worker);
console.log(`dist/index.html  ${page.length.toLocaleString()} bytes`);
console.log(`dist/worker.js   ${worker.length.toLocaleString()} bytes`);
