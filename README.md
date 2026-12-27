# Loopshot

One theme, twelve people, one photo each. When the ring is full it closes for good on BOT Chain, with everyone's name on it.

**Contract (BOT Chain mainnet, chain ID 677):** not deployed yet. After deploying, put the address here and in `src/config.js`.

## Run it

```sh
npm install
npm run dev
```

With no contract address the site runs as a labelled demo: sample loops in memory, nothing goes on-chain. Add `?demo` to any address to see the demo after launch.

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the site into `dist/` (with `404.html`, so `/l/3` opens on GitHub Pages) |
| `npm run compile` | Compiles the contract after a change (Solidity 0.8.24, `paris`) |
| `npm test` | Contract and Worker tests |
| `npm run e2e` | Plays the whole flow in a browser against the real contract on a local chain. Needs Playwright |

## Go live

1. **Contract.** `npm run deploy` opens a local page where MetaMask signs the deployment. Try testnet first ([faucet](https://faucet.botchain.ai/basic)), then mainnet. It costs about 0.03 BOT. The wallet that signs becomes the curator, permanently.
2. **Worker.** In `worker/`: `npm install`, set `ALLOWED_ORIGINS` in `wrangler.toml` to your site's address, then

   ```sh
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler secret put PINATA_JWT
   npx wrangler deploy
   ```

   To use an existing shared Worker, import `loopshot` from `worker/src/index.js`; it returns `null` for paths it does not own.
3. **Config.** Set `CONTRACT_ADDRESS` and `WORKER_URL` in `src/config.js`.
4. **Site.** Push to `main` with GitHub Pages set to "GitHub Actions". Add your custom domain in the Pages settings.

To verify the source on scan.botchain.ai, upload `contracts/standard-input.json` (compiler 0.8.24, standard JSON input).

## How it fits together

- `contracts/LoopRing.sol`: the rules. One shot per wallet, spot = order of arrival, the 12th shot closes the loop in the same transaction.
- `worker/`: AI themes, titles and caption checks with Claude (captions only, never photos), metadata removal, IPFS pinning.
- `src/ring.js`: the ring, its film strip form, and Dot.
- `src/chain/`: `live.js` talks to the contract, `demo.js` holds the samples.

Sample photos are from Unsplash (free licence, commercial use allowed); photographers are listed in `public/photos/CREDITS.md`.
