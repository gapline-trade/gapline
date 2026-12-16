// ML-DSA-65 (FIPS 204) from @noble/post-quantum (MIT, audited, pure JS, no network).
// The Worker signs each call with it; the page checks those signatures with the published public key.
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
const CTX = new TextEncoder().encode('gapline-calls-v1');
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const enc = (s) => new TextEncoder().encode(s);
export const alg = 'ML-DSA-65';
export function keygen(seed) { return ml_dsa65.keygen(seed); }
export function sign(text, secretKey) { return b64(ml_dsa65.sign(enc(text), secretKey, { context: CTX })); }
export function verify(sigB64, text, pkB64) { try { return ml_dsa65.verify(unb64(sigB64), enc(text), unb64(pkB64), { context: CTX }); } catch (e) { return false; } }
export { b64, unb64 };
// Warm the tables once so the first real signature is quick.
export function warm() { const k = ml_dsa65.keygen(new Uint8Array(32)); const m = enc('warm'); ml_dsa65.verify(ml_dsa65.sign(m, k.secretKey, { context: CTX }), m, k.publicKey, { context: CTX }); }
