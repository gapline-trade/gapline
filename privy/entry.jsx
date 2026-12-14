// Gapline × Privy bridge.
// Built into one script (scripts/privy.bundle.js) that the app loads only when someone picks
// "Email or Google" or "WalletConnect". It exposes window.GaplinePrivy with three calls:
//   connect('social' | 'wc')  -> { address, provider, kind }   (provider is a standard EIP-1193 provider)
//   restore(kind, address)     -> same, or null if that session is gone
//   disconnect(kind)
// Everything after that (Robinhood Chain, Lighter, signing) goes through the app's normal wallet code.
import { Buffer } from 'buffer';
if (!globalThis.Buffer) globalThis.Buffer = Buffer;
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { PrivyProvider, usePrivy, useWallets, useLogin, useConnectWallet, useLogout } from '@privy-io/react-auth';
import { robinhood } from 'viem/chains';

const APP_ID = window.GAPLINE_PRIVY_APP_ID;
const LOGO = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-135 -110 270 220"><clipPath id="c"><circle r="100"/></clipPath><circle r="100" fill="#ff9a3c"/><path d="M-130 44L-52 12L-12 32L36 -26L130 -52L130 140L-130 140Z" fill="#4fd1ff" clip-path="url(#c)"/><path d="M-130 44L-52 12L-12 32L36 -26L130 -52" fill="none" stroke="#0a1211" stroke-width="13" stroke-linejoin="round"/></svg>');

/* live state pushed out of React, plus waiters for it */
const S = { ready: false, authenticated: false, wallets: [], walletsReady: false, api: null };
const waiters = new Set();
function push(patch) { Object.assign(S, patch); waiters.forEach((w) => w()); }
function until(test, ms, onTimeout) {
  return new Promise((resolve, reject) => {
    let done = false;
    const check = () => { if (done) return; let v; try { v = test(); } catch (e) { done = true; waiters.delete(check); reject(e); return; } if (v) { done = true; waiters.delete(check); clearTimeout(t); resolve(v); } };
    const t = setTimeout(() => { if (done) return; done = true; waiters.delete(check); reject(new Error(onTimeout || 'Timed out')); }, ms);
    waiters.add(check); check();
  });
}

let pending = null; // { kind, reject }
function fail(msg) { if (pending) { const p = pending; pending = null; p.reject(new Error(msg)); } }

function Bridge() {
  const { ready, authenticated } = usePrivy();
  const { wallets, ready: walletsReady } = useWallets();
  const { login } = useLogin({ onError: (e) => fail(e === 'exited_auth_flow' ? 'Sign in cancelled' : 'Sign in failed (' + e + ')') });
  const { connectWallet } = useConnectWallet({
    onSuccess: ({ wallet }) => push({ lastConnected: wallet }),
    onError: (e) => fail(e === 'exited_link_flow' || e === 'exited_auth_flow' ? 'Wallet connection cancelled' : 'Wallet connection failed (' + e + ')')
  });
  const { logout } = useLogout();
  useEffect(() => { push({ ready, authenticated, wallets, walletsReady, api: { login, connectWallet, logout } }); }, [ready, authenticated, wallets, walletsReady, login, connectWallet, logout]);
  return null;
}

const embedded = () => S.wallets.find((w) => w.walletClientType === 'privy' && w.type === 'ethereum');
const external = (addr) => S.wallets.find((w) => w.walletClientType !== 'privy' && w.type === 'ethereum' && (!addr || w.address.toLowerCase() === addr.toLowerCase()));

async function wrap(w, kind) {
  try { await w.switchChain(robinhood.id); } catch (e) { /* the app adds/switches the chain itself if needed */ }
  const provider = await w.getEthereumProvider();
  return { address: w.address, provider, kind };
}

async function connect(kind) {
  await until(() => S.ready && S.walletsReady && S.api, 20000, 'Privy did not load. Check your connection and try again.');
  if (pending) fail('Started again');
  return new Promise((resolve, reject) => {
    pending = { kind, reject };
    const ok = (v) => { if (pending && pending.kind === kind) { pending = null; resolve(v); } };
    if (kind === 'social') {
      const have = () => S.authenticated && embedded();
      if (!have()) S.api.login({ loginMethods: ['email', 'google'] });
      until(have, 300000, 'Sign in timed out').then((w) => wrap(w, kind)).then(ok, (e) => { if (pending) fail(e.message); });
    } else {
      push({ lastConnected: null });
      S.api.connectWallet({ walletList: ['wallet_connect', 'robinhood_wallet', 'rainbow', 'okx_wallet', 'zerion', 'uniswap'], walletChainType: 'ethereum-only' });
      until(() => S.lastConnected && external(S.lastConnected.address), 300000, 'Wallet connection timed out').then((w) => wrap(w, kind)).then(ok, (e) => { if (pending) fail(e.message); });
    }
  });
}

async function restore(kind, address) {
  try { await until(() => S.ready && S.walletsReady, 12000); } catch (e) { return null; }
  // external wallets can take a moment to re-attach after page load
  const find = () => (kind === 'social' ? (S.authenticated && embedded()) : external(address));
  let w = find();
  if (!w) { try { w = await until(find, kind === 'social' ? 4000 : 6000); } catch (e) { return null; } }
  if (!w || w.address.toLowerCase() !== String(address).toLowerCase()) return null;
  return wrap(w, kind);
}

async function disconnect(kind) {
  try {
    if (kind === 'social') { if (S.api && S.authenticated) await S.api.logout(); }
    else { const w = external(); if (w) await w.disconnect(); }
  } catch (e) { /* already gone */ }
}

const el = document.createElement('div');
el.id = 'privy-root';
document.body.appendChild(el);
createRoot(el).render(
  <PrivyProvider
    appId={APP_ID}
    config={{
      loginMethods: ['email', 'google'],
      appearance: { theme: 'dark', accentColor: '#ff9a3c', logo: LOGO, landingHeader: 'Sign in to Gapline', walletChainType: 'ethereum-only', showWalletLoginFirst: false },
      embeddedWallets: { ethereum: { createOnLogin: 'users-without-wallets' } },
      defaultChain: robinhood,
      supportedChains: [robinhood]
    }}
  >
    <Bridge />
  </PrivyProvider>
);

window.GaplinePrivy = { connect, restore, disconnect, version: 1 };
window.dispatchEvent(new Event('gapline-privy-ready'));
