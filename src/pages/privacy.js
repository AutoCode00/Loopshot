import { h, url } from '../util.js';
export default ({ root }) => {
  const s = (t, ...p) => [h('h2', t), ...p.map(x => h('p', x))];
  root.append(h('article.prose', h('h1.big', 'Privacy'),
    s('What becomes public for good', 'When you add to a loop, your photo is stored on IPFS. Your wallet address, caption, the photo’s address and the time are written to BOT Chain. Anyone can see them, and nobody can delete them, including us.'),
    s('What we remove', 'Before a photo is stored we strip its hidden data, including the location where it was taken. We cannot blur or remove anything visible in the picture, so look at it closely before you add it.'),
    s('What AI sees', 'AI reads captions, to check them and to write the title of a closed loop. It never receives your photos.'),
    s('Hiding a photo', 'The curator can hide a photo from this website. The on-chain record and the IPFS copy stay where they are.'),
    s('What we keep', 'There are no accounts, cookies or analytics. Your browser remembers that you connected a wallet, and you can disconnect at any time. Your IP address is used for a moment to limit how many requests one person can send.'),
    h('p', h('a.btn', { href: url('/') }, 'Back to Loopshot'))));
};
