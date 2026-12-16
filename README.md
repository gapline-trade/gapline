<p align="center">
  <img src="brand/logo.svg" width="88" alt="Gapline logo">
</p>

<h1 align="center">Gapline</h1>

<p align="center">
  Pair trading on Robinhood Chain. Long one market, short another, as one basket.<br>
  <a href="https://gapline.trade">gapline.trade</a> · <a href="https://x.com/gaplinetrade">@gaplinetrade</a>
</p>

---

Gapline is a trading front end for the perpetual futures on [Lighter](https://lighter.xyz) on Robinhood Chain. Instead of betting on one direction, you pick two markets, go long the one you think is stronger and short the one you think is weaker, and hold them as one basket. What you trade is the gap between them.

The whole app is one static page. It runs in your browser and talks directly to Robinhood Chain and the Lighter API. There is no Gapline server and no Gapline database.

## What's inside

| Page | What it does |
| --- | --- |
| **Build** | Swipe through markets card by card. Long or short each one; your picks collect into one basket. Sectors and Spikes show what is moving. |
| **Ideas** | Pair ideas ranked from live price, funding and open interest, with every number shown. |
| **Markets** | Every perp on Lighter RH, grouped by sector, price and volume. |
| **Portfolio / Positions** | Your baskets and open legs, with live P&L, ready to close in one click. |
| **Calls** | Pairs posted with the reasoning behind them, signed by the author's wallet and tracked from Lighter's price at the minute they go up. Early access: $GAPL holders post first. |
| **Core Lab** | For $GAPL Core holders: a 180-day pair check, an exit simulator and a correlation map for any deck. |
| **Docs** | How Gapline works, fees, and the $GAPL token. |

Also: pair links (`/p/NVDA-AMD` opens that pair's match), a pair of the day on the home page, and a live counter of the $GAPL held by the dead address.

## How trading works

1. **Connect** a wallet (MetaMask, Rabby, Coinbase Wallet, Robinhood Wallet, Bitget Wallet or any browser wallet), scan a QR code with a mobile wallet through WalletConnect, or sign in with email or Google to get a self-custodial wallet made by [Privy](https://privy.io). Gapline switches it to Robinhood Chain (chain ID 4663).
2. **Fund** your own Lighter account by depositing USDG on Robinhood Chain into the Lighter contract. Your margin stays in your Lighter account.
3. **Enable** trading with one wallet signature. This registers a Lighter API key (slot 222) that signs orders from this browser. Withdrawals signed with it can only go back to your own wallet address.
4. **Trade.** Pick one leverage for the basket, from 1x up to the lowest maximum among its legs on Lighter. Gapline sends Lighter's UpdateLeverage for any leg that needs it, then each leg as a market order (IOC, up to 1% slippage). Closing sends reduce-only orders for every leg.

## Security model

- **Non-custodial.** Funds sit in your own Lighter account. Gapline never holds them.
- **Official signer.** Orders are signed by the official Lighter signer (`lighter-go` v1.0.14, WebAssembly build). The page downloads it from jsDelivr and checks its SHA-256 against a pinned hash before using it.
- **Privy loads only on request.** Email/Google sign-in and WalletConnect come from Privy's SDK, built into `dist/privy-<hash>.js`. The page fetches it only when someone picks one of those options, from this repo on jsDelivr, and the browser checks it against a pinned SHA-384 (subresource integrity) before running it.
- **Your key stays in your browser, encrypted.** The trading key is stored with AES-256-GCM under a non-extractable WebCrypto key kept in IndexedDB, never as plain text and never sent anywhere. A passkey (WebAuthn PRF) or a passphrase (PBKDF2-SHA-256, 600,000 rounds) can add a second lock; then the key is opened once per visit and held only in memory. Keys saved by older versions are encrypted on the next visit. "Forget key" in the account panel removes it.
- **Post-quantum where it counts.** gapline.trade negotiates X25519MLKEM768 (hybrid ML-KEM) over TLS 1.3 through Cloudflare. The trading key uses AES-256. Every call is sealed by the Worker with ML-DSA-65 (FIPS 204, [@noble/post-quantum](https://github.com/paulmillr/noble-post-quantum)) and the page checks each seal against `/api/pq-key`.
- **One official site.** The only official Gapline site is **gapline.trade** and the only official account is **@gaplinetrade**. A fork can change any of this code, so never sign the "Register Lighter Account" message on another domain.

See [SECURITY.md](SECURITY.md) to report a problem.

## Run it locally

You need [Node.js](https://nodejs.org) 18 or newer. No packages to install.

```bash
git clone https://github.com/gapline-trade/gapline.git
cd gapline
npm run build
```

Then open `dist/index.html` in a browser.

`scripts/privy.bundle.js` is prebuilt. To rebuild it (for example to upgrade Privy): `cd privy && npm install && cd .. && node scripts/build-privy.mjs`, then `npm run build`.

## Deploy to Cloudflare Workers

1. Run `npm run build`.
2. Upload the new `dist/privy-<hash>.js` to this GitHub repo first. The page loads it from `cdn.jsdelivr.net/gh/gapline-trade/gapline@main/dist/`.
3. In Cloudflare, open **Workers & Pages**, create or open a Worker, and choose **Edit code**.
4. Replace everything in the editor with the contents of `dist/worker.js` and click **Deploy**.

The Worker serves the page, pair links (`/p/LONG-SHORT`, with their own preview text), the Calls API (`/api/calls`) and the ML-DSA public key for call seals (`/api/pq-key`). No secrets are needed: the ML-DSA signing seed is created on the first request and kept in the D1 database. To supply your own instead, add a secret `PQ_SEED` (64 hex characters) before the first call is posted.

Calls store their record in a Cloudflare D1 database:

1. In Cloudflare, open **Storage & Databases → D1** and create a database (any name, for example `gapline`).
2. Open the Worker, then **Settings → Bindings → Add → D1 database**. Set the variable name to `DB` and pick that database.
3. Deploy. The Worker creates its table on the first request.

Without the binding everything else works and the Calls page says posting is switching on. Wallet signatures are checked with Robinhood Chain's `ecrecover` precompile, and entry and exit prices come from Lighter at the minute of posting, so neither can be chosen by the client.

## Configuration

All settings are at the top of [`src/10-core.js`](src/10-core.js) in `CONFIG`:

| Setting | Meaning |
| --- | --- |
| `contract` | The $GAPL contract address, shown on the site once it is set. |
| `holder` | $GAPL balances for the Holder and Core tiers. The app reads the connected wallet's balance with `balanceOf`; nothing is staked or approved. |
| `dead` | The burn address. The home page and docs show its live $GAPL balance. |
| `calls` | Calls early access: the lowest tier that can post and calls per day by tier. `CALLS_RULES` in `scripts/worker.template.js` enforces the same numbers on the server. |
| `links` | X and GitHub links in the header and footer. A link left empty is hidden. |
| `integrator` | Optional partner fee through Lighter's integrator program. `account: 0` turns it off. |
| `slippage` | How far past the best price a market order may fill. |
| `signerUrl`, `signerSha256` | Where the Lighter signer comes from and the hash it must match. |
| `privy` | Privy App ID for Email/Google sign-in and WalletConnect. `src` and `sri` are filled in by the build. In the Privy dashboard, list your domain under Allowed Origins. |

## Project layout

```
src/            the page, split into parts that are joined in name order
  01-head.html    styles and fonts
  02-home.html    header and home page
  03-app.html     Build, Ideas, Calls, Markets, Portfolio, Positions
  04-docs.html    docs and overlays
  05-data.html    market snapshot used before live data loads
  06-go-runtime.html  Go WebAssembly runtime for the signer
  10-core.js      settings, data, router, home
  11-views.js     Build, Ideas, Markets, Portfolio, Positions
  12-trading.js   wallet, Lighter account, signing, orders, holder perks
  12b-calls.js    Calls: feed, posting, closing, ML-DSA seal check
  12c-vault.js    encrypted storage for the trading key (AES-256-GCM, passkey, passphrase)
  13-init.js      start-up
scripts/        build scripts, Worker template (pair links, Calls API), prebuilt Privy and ML-DSA bundles
privy/          source of the Privy bridge (entry.jsx) and its package.json
pq/             source of the ML-DSA bundle (entry.js) and its package.json; rebuild with scripts/build-pq.mjs
dist/           built files (index.html, worker.js)
brand/          logo
```

Market numbers load live from the Lighter API every 20 seconds. Until they arrive, the page shows a bundled snapshot from Lighter and DefiLlama (`src/05-data.html`, taken 7 Dec 2026).

## License

[MIT](LICENSE). Third-party parts are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
