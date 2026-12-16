# Security

## Official links

- Site: **https://gapline.trade**
- X: **https://x.com/gaplinetrade**

Anything else claiming to be Gapline, including forks of this repository, is not ours. Only use the Enable step on gapline.trade.

## What the app stores

The page keeps a few things in your browser's local storage:

- the Lighter API key it registers for you (`gl_key_…`), used to sign orders from this browser. It is stored encrypted with AES-256-GCM; the key that opens it is a non-extractable WebCrypto key in IndexedDB (`gapline-vault`). An optional passkey or passphrase adds a second layer.
- the wallet you last connected (`gl_wallet`)
- your baskets and tracked ideas (`gl_baskets_…`, `lb_tracked`)

None of this is sent to a Gapline server. The Gapline Worker only receives what you choose to post as a call (signed by your wallet), and it seals each call with ML-DSA-65. "Forget key" in the account panel removes the trading key.

## Reporting a problem

If you find a security issue, please send a direct message to [@gaplinetrade](https://x.com/gaplinetrade) on X instead of opening a public issue. Include what you found and how to reproduce it. We'll reply as soon as we can.
