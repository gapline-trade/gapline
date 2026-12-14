// Builds scripts/privy.bundle.js from privy/entry.jsx (one-time, or when upgrading Privy).
// Usage: cd privy && npm install && cd .. && node scripts/build-privy.mjs
import { build } from './../privy/node_modules/esbuild/lib/main.js';
const r = await build({
  entryPoints: [new URL('../privy/entry.jsx', import.meta.url).pathname],
  outfile: new URL('./privy.bundle.js', import.meta.url).pathname,
  bundle: true, format: 'iife', minify: true, platform: 'browser', target: ['es2020'],
  jsx: 'automatic', legalComments: 'none', logLevel: 'warning', metafile: true,
  inject: [new URL('../privy/shim.js', import.meta.url).pathname],
  define: { 'process.env.NODE_ENV': '"production"', global: 'globalThis' },
  alias: { '@stripe/stripe-js': new URL('../privy/stub-stripe.js', import.meta.url).pathname },
  nodePaths: [new URL('../privy/node_modules', import.meta.url).pathname]
});
const out = Object.values(r.metafile.outputs)[0];
console.log('scripts/privy.bundle.js', out.bytes.toLocaleString(), 'bytes');
