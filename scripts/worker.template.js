// Gapline - Cloudflare Worker. Paste this whole file into the Worker editor and deploy.
// Serves the app, pair links (/p/NVDA-AMD) and the Calls API (/api/calls).
// Calls need a D1 database bound to this Worker as DB (Settings -> Bindings -> D1 database, variable name DB).
// Without it the app still runs and the Calls page says posting is switching on.
// Each call is also signed by this Worker with ML-DSA-65 (FIPS 204, post-quantum). The signing seed is made on
// first use and kept in that D1 database. To supply your own, add a secret PQ_SEED (64 hex characters) before the first call.
/*__PQ__*/
try { GaplinePQ.warm(); } catch (e) {}
const HTML = __HTML__;
const OG_JPG = '__OG__';

const CFG = {
  rpc: 'https://rpc.mainnet.chain.robinhood.com',
  lighter: 'https://api.rh.lighter.xyz/api/v1/',
  gapl: '0x23072859b92d12D6Bdd9a205dE6AFf40f89e51ae',
  site: 'https://gapline.trade'
};
// Calls early access: who can post and how often. index.html shows the same numbers (CONFIG.calls).
const CALLS_RULES = { minTier: 1, perDay: { 1: 2, 2: 5 }, whyMin: 12, whyMax: 240, legsMax: 4, skewMs: 10 * 60e3, holder: 100000, core: 1000000 };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (path === '/api/calls' && request.method === 'GET') return await listCalls(env, ctx);
      if (path === '/api/calls' && request.method === 'POST') return await postCall(request, env, ctx);
      if (path === '/api/calls/close' && request.method === 'POST') return await closeCall(request, env, ctx);
      if (path === '/api/pq-key' && request.method === 'GET') return await pqKey(env);
      if (path.startsWith('/api/')) return json({ error: 'not_found', message: 'Unknown endpoint' }, 404);
      if (path === '/og.jpg') return new Response(Uint8Array.from(atob(OG_JPG), (c) => c.charCodeAt(0)), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
      const pm = path.match(/^\/p\/([A-Za-z0-9,+]{1,60}-[A-Za-z0-9,+]{1,60})\/?$/);
      if (pm) return page(pairPage(pm[1]));
      return page(HTML);
    } catch (e) {
      if (path.startsWith('/api/')) return json({ error: 'server', message: 'Something went wrong on our side. Try again in a moment.' }, 500);
      return page(HTML);
    }
  }
};

function page(html) {
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' } });
}
function json(obj, status = 200, cache) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache || 'no-store', 'x-content-type-options': 'nosniff' } });
}

/* ---------- pair links: a page with its own preview text, then the app opens #pair/... ---------- */
function pairPage(raw) {
  const [l, s] = raw.toUpperCase().split('-');
  const side = (x) => x.split(/[,+]/).filter((v) => /^[A-Z0-9]{1,15}$/.test(v)).slice(0, 4);
  const L = side(l), S = side(s);
  if (!L.length || !S.length) return HTML;
  const hash = '#pair/' + L.join(',') + '-' + S.join(',');
  const title = `Long ${L.join(' + ')}, short ${S.join(' + ')} · Gapline`;
  const desc = `Check ${L.join(' + ')} against ${S.join(' + ')} on Gapline: momentum, hedge and history from Lighter daily closes, then open it as one basket on Robinhood Chain.`;
  const link = CFG.site + '/p/' + L.join(',') + '-' + S.join(',');
  const meta = `<meta property="og:type" content="website"><meta property="og:site_name" content="Gapline"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${link}"><meta property="og:image" content="${CFG.site}/og.jpg"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@gaplinetrade"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${desc}"><meta name="twitter:image" content="${CFG.site}/og.jpg">`;
  const a = HTML.indexOf('<!--og-->'), b = HTML.indexOf('<!--/og-->');
  const base = a >= 0 && b > a ? HTML.slice(0, a) + meta + HTML.slice(b + 10) : HTML;
  return base.replace('<title>Gapline</title>', `<script>history.replaceState(null,'','/${hash}')</script><title>${title}</title>`);
}

/* ---------- Robinhood Chain and Lighter ---------- */
async function rpc(method, params) {
  const r = await fetch(CFG.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error('rpc: ' + (j.error.message || 'error'));
  return j.result;
}
async function gaplBalance(addr) {
  const r = await rpc('eth_call', [{ to: CFG.gapl, data: '0x70a08231' + addr.slice(2).padStart(64, '0') }, 'latest']);
  return Number(BigInt(r || '0x0') / 10n ** 12n) / 1e6;
}
let PX = { at: 0, map: null };
async function lighterPrices() {
  if (PX.map && Date.now() - PX.at < 20000) return PX.map;
  const j = await (await fetch(CFG.lighter + 'orderBookDetails')).json();
  const m = {};
  (j.order_book_details || []).forEach((x) => { if (x.market_type === 'perp' && x.status === 'active' && +x.last_trade_price > 0) m[x.symbol] = +x.last_trade_price; });
  PX = { at: Date.now(), map: m };
  return m;
}

/* ---------- wallet signatures: keccak256 here, ecrecover by Robinhood Chain's precompile at 0x01 ---------- */
const RC = [0x1n, 0x8082n, 0x800000000000808an, 0x8000000080008000n, 0x808bn, 0x80000001n, 0x8000000080008081n, 0x8000000000008009n, 0x8an, 0x88n, 0x80008009n, 0x8000000an, 0x8000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n, 0x800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n, 0x80000001n, 0x8000000080008008n];
const ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
const M64 = (1n << 64n) - 1n;
const rotl = (v, n) => (n === 0 ? v : ((v << BigInt(n)) | (v >> BigInt(64 - n))) & M64);
function keccakF(A) {
  for (let r = 0; r < 24; r++) {
    const C = [0, 1, 2, 3, 4].map((x) => A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20]);
    for (let x = 0; x < 5; x++) { const D = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1); for (let y = 0; y < 25; y += 5) A[y + x] ^= D; }
    const B = new Array(25);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(A[x + 5 * y], ROT[x + 5 * y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) A[x + 5 * y] = B[x + 5 * y] ^ (~B[((x + 1) % 5) + 5 * y] & M64 & B[((x + 2) % 5) + 5 * y]);
    A[0] ^= RC[r];
  }
}
function keccak256(bytes) {
  const rate = 136, n = Math.floor(bytes.length / rate) + 1, P = new Uint8Array(n * rate);
  P.set(bytes); P[bytes.length] ^= 0x01; P[n * rate - 1] ^= 0x80;
  const A = new Array(25).fill(0n);
  for (let b = 0; b < n; b++) {
    for (let i = 0; i < 17; i++) { let v = 0n; for (let k = 7; k >= 0; k--) v = (v << 8n) | BigInt(P[b * rate + i * 8 + k]); A[i] ^= v; }
    keccakF(A);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i++) { let v = A[i]; for (let k = 0; k < 8; k++) { out[i * 8 + k] = Number(v & 0xffn); v >>= 8n; } }
  return out;
}
const hex = (u8) => [...u8].map((b) => b.toString(16).padStart(2, '0')).join('');
function personalHash(msg) {
  const body = new TextEncoder().encode(msg);
  const pre = new TextEncoder().encode('\x19Ethereum Signed Message:\n' + body.length);
  const all = new Uint8Array(pre.length + body.length); all.set(pre); all.set(body, pre.length);
  return keccak256(all);
}
async function signer(msg, sig) {
  const s = String(sig || '').replace(/^0x/, '');
  if (!/^[0-9a-fA-F]{130}$/.test(s)) return null;
  let v = parseInt(s.slice(128, 130), 16); if (v < 27) v += 27;
  if (v !== 27 && v !== 28) return null;
  const data = '0x' + hex(personalHash(msg)) + v.toString(16).padStart(64, '0') + s.slice(0, 64) + s.slice(64, 128);
  const r = await rpc('eth_call', [{ to: '0x0000000000000000000000000000000000000001', data }, 'latest']);
  if (!r || r.length < 66 || /^0x0*$/.test(r)) return null;
  return '0x' + r.slice(-40).toLowerCase();
}

/* ---------- Calls ---------- */
let SCHEMA = false;
async function db(env) {
  if (!env || !env.DB) return null;
  if (!SCHEMA) {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS calls (id TEXT PRIMARY KEY, author TEXT NOT NULL, tier INTEGER NOT NULL, long TEXT NOT NULL, short TEXT NOT NULL, why TEXT NOT NULL, entry TEXT NOT NULL, t INTEGER NOT NULL, msg TEXT NOT NULL, sig TEXT NOT NULL, closed_t INTEGER, exit TEXT, close_msg TEXT, close_sig TEXT)').run();
    await env.DB.prepare('CREATE INDEX IF NOT EXISTS calls_t ON calls (t)').run();
    await env.DB.prepare('CREATE INDEX IF NOT EXISTS calls_author ON calls (author, t)').run();
    try { await env.DB.prepare('ALTER TABLE calls ADD COLUMN pq_sig TEXT').run(); } catch (e) {}
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run();
    SCHEMA = true;
  }
  return env.DB;
}
const off = () => json({ error: 'calls_off', message: 'Calls are switching on. Posting opens to $GAPL holders first.' }, 503);
const bad = (message, code = 'bad_request', status = 400) => json({ error: code, message }, status);
function fields(msg, head) {
  const lines = String(msg).split('\n');
  if (lines[0] !== head) return null;
  const f = {};
  for (const l of lines.slice(1)) { const i = l.indexOf(': '); if (i < 1) return null; const k = l.slice(0, i); if (k in f) return null; f[k] = l.slice(i + 2); }
  return f;
}
function rowOut(r) {
  return { id: r.id, author: r.author, tier: r.tier, long: r.long.split(','), short: r.short.split(','), why: r.why, entry: JSON.parse(r.entry), t: r.t, closed_t: r.closed_t || null, exit: r.exit ? JSON.parse(r.exit) : null, msg: r.msg, sig: r.sig, close_msg: r.close_msg || null, close_sig: r.close_sig || null, pq_sig: r.pq_sig || null };
}
async function listCalls(env, ctx) {
  const D = await db(env); if (!D) return off();
  const { results } = await D.prepare('SELECT * FROM calls ORDER BY t DESC LIMIT 300').all();
  if (ctx && (results || []).some((r) => !r.pq_sig)) ctx.waitUntil(sealPending(env, D).catch(() => {}));
  return json({ calls: (results || []).map(rowOut), rules: { minTier: CALLS_RULES.minTier, perDay: CALLS_RULES.perDay } }, 200, 'public, max-age=10');
}

/* ---- ML-DSA-65 seal on every call: post-quantum proof that the record came from Gapline and was not changed ----
   The signed text is rebuilt the same way in the page (pqText in 12b-calls.js), which checks it with /api/pq-key. */
let PQKEYS = null;
async function pqKeys(env, D) {
  if (PQKEYS) return PQKEYS;
  let seedHex = env && typeof env.PQ_SEED === 'string' && /^[0-9a-fA-F]{64}$/.test(env.PQ_SEED.trim()) ? env.PQ_SEED.trim().toLowerCase() : null;
  if (!seedHex) {
    const fresh = hex(crypto.getRandomValues(new Uint8Array(32)));
    await D.prepare('INSERT OR IGNORE INTO meta (k, v) VALUES (?, ?)').bind('mldsa65_seed', fresh).run();
    const row = await D.prepare('SELECT v FROM meta WHERE k = ?').bind('mldsa65_seed').first();
    seedHex = row && row.v;
  }
  const seed = Uint8Array.from(seedHex.match(/../g), (h) => parseInt(h, 16));
  const k = GaplinePQ.keygen(seed);
  const pk = GaplinePQ.b64(k.publicKey);
  const fp = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', k.publicKey))).slice(0, 32);
  PQKEYS = { sk: k.secretKey, pk, fp };
  return PQKEYS;
}
function pqText(r) {
  return 'gapline-call-v1\n' + JSON.stringify([r.id, r.author, r.tier, r.long, r.short, r.why, r.entry, r.t, r.msg, r.sig, r.closed_t || 0, r.exit || '', r.close_sig || '']);
}
async function seal(env, D, id) {
  const r = await D.prepare('SELECT * FROM calls WHERE id = ?').bind(id).first();
  if (!r) return;
  const K = await pqKeys(env, D);
  const sig = GaplinePQ.sign(pqText(r), K.sk);
  await D.prepare('UPDATE calls SET pq_sig = ? WHERE id = ? AND closed_t IS ?').bind(sig, id, r.closed_t === undefined ? null : r.closed_t).run();
}
async function sealPending(env, D) {
  const { results } = await D.prepare('SELECT id FROM calls WHERE pq_sig IS NULL ORDER BY t DESC LIMIT 2').all();
  for (const r of results || []) await seal(env, D, r.id);
}
async function pqKey(env) {
  const D = await db(env); if (!D) return off();
  const K = await pqKeys(env, D);
  return json({ alg: GaplinePQ.alg, standard: 'FIPS 204', context: 'gapline-calls-v1', publicKey: K.pk, fingerprint: K.fp }, 200, 'public, max-age=300');
}
async function readBody(request) {
  const text = await request.text();
  if (text.length > 4000) return null;
  try { const j = JSON.parse(text); return j && typeof j.msg === 'string' && typeof j.sig === 'string' ? j : null; } catch (e) { return null; }
}
async function postCall(request, env, ctx) {
  const D = await db(env); if (!D) return off();
  const body = await readBody(request); if (!body) return bad('The call could not be read.');
  const f = fields(body.msg, 'Gapline call');
  if (!f || !f.Long || !f.Short || !f.Why || !f.Wallet || !f.Time) return bad('The call is missing a field.');
  const t = +f.Time, now = Date.now();
  if (!Number.isFinite(t) || Math.abs(now - t) > CALLS_RULES.skewMs) return bad('The signature is too old. Post it again.');
  const wallet = f.Wallet.toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(wallet)) return bad('The wallet address is not valid.');
  const side = (x) => x.split(',');
  const L = side(f.Long), S = side(f.Short);
  const okSym = (s) => /^[A-Z0-9]{1,15}$/.test(s);
  if (!L.length || !S.length || L.length > CALLS_RULES.legsMax || S.length > CALLS_RULES.legsMax || !L.concat(S).every(okSym)) return bad('Pick one to four markets on each side.');
  if (new Set(L.concat(S)).size !== L.length + S.length) return bad('A market can only be on one side, once.');
  const why = f.Why.trim();
  if (why.length < CALLS_RULES.whyMin || why.length > CALLS_RULES.whyMax) return bad(`Write between ${CALLS_RULES.whyMin} and ${CALLS_RULES.whyMax} characters.`);
  const who = await signer(body.msg, body.sig);
  if (!who || who !== wallet) return bad('The signature does not match this wallet.', 'bad_signature', 401);
  const bal = await gaplBalance(wallet);
  const tier = bal >= CALLS_RULES.core ? 2 : bal >= CALLS_RULES.holder ? 1 : 0;
  if (tier < CALLS_RULES.minTier) return bad(`Posting is open to $GAPL holders first (${CALLS_RULES.holder.toLocaleString('en-US')}+ GAPL).`, 'not_holder', 403);
  const px = await lighterPrices();
  const entry = {};
  for (const s of L.concat(S)) { if (!(px[s] > 0)) return bad(`${s} is not trading on Lighter right now.`); entry[s] = px[s]; }
  const id = 'c' + hex(keccak256(new TextEncoder().encode(body.msg + body.sig))).slice(0, 16);
  if (await D.prepare('SELECT id FROM calls WHERE id = ?').bind(id).first()) return bad('This call was already posted.', 'duplicate', 409);
  const day = await D.prepare('SELECT COUNT(*) AS n FROM calls WHERE author = ? AND t > ?').bind(wallet, now - 864e5).first();
  const cap = CALLS_RULES.perDay[tier] || 0;
  if ((day && day.n) >= cap) return bad(`You have posted ${cap} calls in the last 24 hours, the ${tier === 2 ? 'Core' : 'Holder'} limit. Try again later.`, 'limit', 429);
  try {
    await D.prepare('INSERT INTO calls (id, author, tier, long, short, why, entry, t, msg, sig) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, wallet, tier, L.join(','), S.join(','), why, JSON.stringify(entry), now, body.msg, body.sig).run();
  } catch (e) { return bad('This call was already posted.', 'duplicate', 409); }
  if (ctx) ctx.waitUntil(seal(env, D, id).catch(() => {}));
  return json({ ok: true, call: rowOut({ id, author: wallet, tier, long: L.join(','), short: S.join(','), why, entry: JSON.stringify(entry), t: now, msg: body.msg, sig: body.sig }) }, 201);
}
async function closeCall(request, env, ctx) {
  const D = await db(env); if (!D) return off();
  const body = await readBody(request); if (!body) return bad('The request could not be read.');
  const f = fields(body.msg, 'Gapline close');
  if (!f || !f.Call || !f.Wallet || !f.Time) return bad('The request is missing a field.');
  const t = +f.Time, now = Date.now();
  if (!Number.isFinite(t) || Math.abs(now - t) > CALLS_RULES.skewMs) return bad('The signature is too old. Try again.');
  const wallet = f.Wallet.toLowerCase();
  const who = await signer(body.msg, body.sig);
  if (!who || who !== wallet) return bad('The signature does not match this wallet.', 'bad_signature', 401);
  const row = await D.prepare('SELECT * FROM calls WHERE id = ?').bind(f.Call).first();
  if (!row) return bad('That call does not exist.', 'not_found', 404);
  if (row.author !== wallet) return bad('Only the author can close a call.', 'not_author', 403);
  if (row.closed_t) return bad('This call is already closed.', 'closed', 409);
  const px = await lighterPrices();
  const exit = {};
  for (const s of row.long.split(',').concat(row.short.split(','))) { if (!(px[s] > 0)) return bad(`${s} is not trading on Lighter right now, so the exit can't be priced. Try again later.`); exit[s] = px[s]; }
  await D.prepare('UPDATE calls SET closed_t = ?, exit = ?, close_msg = ?, close_sig = ?, pq_sig = NULL WHERE id = ? AND closed_t IS NULL').bind(now, JSON.stringify(exit), body.msg, body.sig, row.id).run();
  if (ctx) ctx.waitUntil(seal(env, D, row.id).catch(() => {}));
  return json({ ok: true });
}
