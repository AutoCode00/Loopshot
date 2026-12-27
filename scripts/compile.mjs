// Compiles LoopRing.sol → src/chain/LoopRing.json (ABI + bytecode) and contracts/standard-input.json (for explorer verification).
import solc from 'solc';
import fs from 'node:fs';
const input = {
  language: 'Solidity',
  sources: { 'LoopRing.sol': { content: fs.readFileSync('contracts/LoopRing.sol', 'utf8') } },
  settings: { evmVersion: 'paris', optimizer: { enabled: true, runs: 200 }, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
};
const out = JSON.parse(solc.compile(JSON.stringify(input)));
for (const e of out.errors ?? []) console.log(e.formattedMessage);
if (out.errors?.some(e => e.severity === 'error')) process.exit(1);
const c = out.contracts['LoopRing.sol'].LoopRing;
fs.mkdirSync('src/chain', { recursive: true });
fs.writeFileSync('src/chain/abi.json', JSON.stringify(c.abi));
fs.writeFileSync('contracts/LoopRing.bytecode.json', JSON.stringify({ compiler: solc.version(), evmVersion: 'paris', runs: 200, bytecode: '0x' + c.evm.bytecode.object }));
fs.writeFileSync('contracts/standard-input.json', JSON.stringify(input, null, 1));
console.log('compiled with', solc.version(), '-', c.evm.bytecode.object.length / 2, 'bytes');
