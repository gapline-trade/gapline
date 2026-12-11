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
| **Docs** | How Gapline works, fees, and the $GAPL token. |

## How trading works

1. **Connect** a wallet (MetaMask, Rabby, Coinbase Wallet, Robinhood Wallet, Bitget Wallet or any browser wallet). Gapline switches it to Robinhood Chain (chain ID 4663).
2. **Fund** your own Lighter account by depositing USDG on Robinhood Chain into the Lighter contract. Your margin stays in your Lighter account.
3. **Enable** trading with one wallet signature. This registers a Lighter API key (slot 222) that signs orders from this browser. Withdrawals signed with it can only go back to your own wallet address.
4. **Trade.** Each leg of a basket is sent to Lighter as a market order (IOC, up to 1% slippage). Closing sends reduce-only orders for every leg.

## Security model

- **Non-custodial.** Funds sit in your own Lighter account. Gapline never holds them.
- **Official signer.** Orders are signed by the official Lighter signer (`lighter-go` v1.0.14, WebAssembly build). The page downloads it from jsDelivr and checks its SHA-256 against a pinned hash before using it.
- **Your key stays in your browser.** The trading key is kept in this browser's local storage and is never sent anywhere. "Forget key" in the account panel removes it.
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

## Deploy to Cloudflare Workers

1. Run `npm run build`.
2. In Cloudflare, open **Workers & Pages**, create or open a Worker, and choose **Edit code**.
3. Replace everything in the editor with the contents of `dist/worker.js` and click **Deploy**.

The Worker serves the page with nothing else attached, so no secrets or environment variables are needed.

## Configuration

All settings are at the top of [`src/10-core.js`](src/10-core.js) in `CONFIG`:

| Setting | Meaning |
| --- | --- |
| `contract` | The $GAPL contract address, shown on the site once it is set. |
| `holder` | $GAPL balances for the Holder and Core tiers. The app reads the connected wallet's balance with `balanceOf`; nothing is staked or approved. |
| `links` | X and GitHub links in the header and footer. A link left empty is hidden. |
| `integrator` | Optional partner fee through Lighter's integrator program. `account: 0` turns it off. |
| `slippage` | How far past the best price a market order may fill. |
| `signerUrl`, `signerSha256` | Where the Lighter signer comes from and the hash it must match. |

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
  12-trading.js   wallet, Lighter account, signing, orders
  13-init.js      start-up
scripts/        build script and Worker template
dist/           built files (index.html, worker.js)
brand/          logo
```

Market numbers load live from the Lighter API every 20 seconds. Until they arrive, the page shows a bundled snapshot from Lighter and DefiLlama (`src/05-data.html`, taken 7 Dec 2026).

## License

[MIT](LICENSE). Third-party parts are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
