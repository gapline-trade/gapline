// Bundles pq/entry.js into scripts/pq.bundle.js (one IIFE that sets a global GaplinePQ).
// build.mjs puts that file into both the page and the Worker.
// Usage: cd pq && npm install && cd .. && node scripts/build-pq.mjs
import { build } from '../pq/node_modules/esbuild/lib/main.js';
await build({ entryPoints: [new URL('../pq/entry.js', import.meta.url).pathname], bundle: true, minify: true, format: 'iife', globalName: 'GaplinePQ', target: 'es2020', legalComments: 'none', banner: { js: '/*! ML-DSA-65 from @noble/post-quantum 0.8.0 and @noble/hashes, (c) Paul Miller (paulmillr.com), MIT License */' }, outfile: new URL('./pq.bundle.js', import.meta.url).pathname });
console.log('scripts/pq.bundle.js written');
