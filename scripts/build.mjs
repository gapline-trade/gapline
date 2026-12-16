// Builds dist/index.html (the whole app in one page) and dist/worker.js (Cloudflare Worker).
// Usage: node scripts/build.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const parts = readdirSync(new URL('src/', root)).sort();

const html = parts.filter((f) => f.endsWith('.html')).map((f) => read('src/' + f)).join('');
const js = parts.filter((f) => f.endsWith('.js')).map((f) => read('src/' + f)).join('');
let page = html + '<script>\n' + read('scripts/pq.bundle.js').trim() + '\n</script>\n<script>\n' + js + '</script>\n</body>\n</html>\n';

// Privy (Email/Google sign-in, WalletConnect): scripts/privy.bundle.js is copied to dist/privy-<hash>.js.
// The page loads it from this repo on jsDelivr, so upload that file to GitHub before deploying the Worker.
mkdirSync(new URL('dist/', root), { recursive: true });
const bundle = new URL('scripts/privy.bundle.js', root);
if (existsSync(bundle)) {
  const b = readFileSync(bundle);
  const name = 'privy-' + createHash('sha256').update(b).digest('hex').slice(0, 10) + '.js';
  for (const f of readdirSync(new URL('dist/', root))) if (/^privy-[0-9a-f]+\.js$/.test(f) && f !== name) unlinkSync(new URL('dist/' + f, root));
  writeFileSync(new URL('dist/' + name, root), b);
  const src = (process.env.PRIVY_BASE || 'https://cdn.jsdelivr.net/gh/gapline-trade/gapline@main/dist/') + name;
  const sri = 'sha384-' + createHash('sha384').update(b).digest('base64');
  page = page.replace('__PRIVY_SRC__', src).replace('__PRIVY_SRI__', sri);
  console.log(`dist/${name}  ${b.length.toLocaleString()} bytes`);
}

const og = readFileSync(new URL('scripts/og.jpg', root)).toString('base64');
// ML-DSA (post-quantum signatures for Calls): the Worker signs with it, the page checks with it. Built by build-pq.mjs.
const pq = read('scripts/pq.bundle.js').trim();
const worker = read('scripts/worker.template.js').replace('__HTML__', () => JSON.stringify(page)).replace('__OG__', () => og).replace('/*__PQ__*/', () => pq);

writeFileSync(new URL('dist/index.html', root), page);
writeFileSync(new URL('dist/worker.js', root), worker);
console.log(`dist/index.html  ${page.length.toLocaleString()} bytes`);
console.log(`dist/worker.js   ${worker.length.toLocaleString()} bytes`);
