# Third-party notices

Gapline's own code is under the MIT license (see LICENSE). It also uses the following.

## Bundled in this repository

### Privy SDK and its dependencies (`scripts/privy.bundle.js`, `dist/privy-*.js`)

Built from `privy/entry.jsx` with `@privy-io/react-auth` 3.53.1, React 18, viem, WalletConnect and their dependencies. Licenses: Apache-2.0 (Privy, WalletConnect/Reown), MIT (React, viem and most others). Each package's own license file is in `privy/node_modules/<package>` after `npm install`. Source: https://github.com/privy-io · https://www.npmjs.com/package/@privy-io/react-auth

### @noble/post-quantum and @noble/hashes (`scripts/pq.bundle.js`, inlined in `dist/index.html` and `dist/worker.js`)

ML-DSA-65 (FIPS 204) used to sign and check the Calls record. Built from `pq/entry.js` with `@noble/post-quantum` 0.8.0 and `@noble/hashes`. License: MIT, Copyright (c) Paul Miller (https://paulmillr.com). Source: https://github.com/paulmillr/noble-post-quantum

### Go WebAssembly runtime (`wasm_exec.js`)

Included in `src/06-go-runtime.html`. It loads the Lighter signer, which is compiled from Go.

Source: https://go.dev · License: BSD 3-Clause

```
Copyright 2009 The Go Authors.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * Neither the name of Google LLC nor the names of its
contributors may be used to endorse or promote products derived from
this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## Loaded at runtime (not stored in this repository)

| What | From | License |
| --- | --- | --- |
| Lighter signer `lighter-go` v1.0.14, `web-wasm/main.wasm` (hash-checked before use) | https://github.com/elliottech/lighter-go via jsDelivr | Apache License 2.0 |
| Tektur and Azeret Mono fonts | Google Fonts | SIL Open Font License 1.1 |

## Data

Market data comes from the public Lighter API on Robinhood Chain. The bundled snapshot in `src/05-data.html` also uses public protocol data from DefiLlama.
