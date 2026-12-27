// The only file to edit after deploying.
const env = import.meta.env;

/** LoopRing on BOT Chain mainnet. While this is empty the site runs as a labelled demo with sample loops. */
export const CONTRACT_ADDRESS = env.VITE_CONTRACT ?? '';

/** Base URL of the Cloudflare Worker, without a trailing slash. */
export const WORKER_URL = env.VITE_WORKER ?? '';

const NETWORKS = {
  677: { chainId: 677, name: 'BOT Chain', rpc: 'https://rpc.botchain.ai', explorer: 'https://scan.botchain.ai' },
  968: { chainId: 968, name: 'BOT Chain Testnet', rpc: 'https://rpc.bohr.life', explorer: 'https://scan.bohr.life' },
};
export const NETWORK = { ...NETWORKS[env.VITE_CHAIN ?? 677], ...(env.VITE_RPC && { rpc: env.VITE_RPC }), currency: { name: 'BOT', symbol: 'BOT', decimals: 18 } };

export const DEMO = !CONTRACT_ADDRESS || new URLSearchParams(location.search).has('demo');
/** Built with `--mode preview`: runs in a sandboxed frame without its own addresses, history or downloads. */
export const PREVIEW = env.MODE === 'preview';
export const SIZE = 12;
export const LIMITS = { theme: 60, caption: 60, title: 40, story: 400, file: 5 * 1024 * 1024 };

export const LINKS = {
  bot: 'https://botchain.ai',
  docs: 'https://dev-docs.botchain.ai',
  faucet: 'https://faucet.botchain.ai/basic',
  telegram: 'https://t.me/BOTChainNetwork',
};

/** Photos are tried from each gateway in turn. */
export const GATEWAYS = [WORKER_URL && WORKER_URL + '/ipfs/', 'https://ipfs.io/ipfs/', 'https://dweb.link/ipfs/'].filter(Boolean);
