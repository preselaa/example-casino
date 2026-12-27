// Makes one TEST wallet and a list of public addresses, one per player and chain. Run it on your own computer, offline.
// npm i @scure/bip39 @scure/bip32 @scure/btc-signer @scure/base @noble/hashes @noble/curves && node make-wallet.mjs 200
import fs from 'fs';
import { generateMnemonic, mnemonicToSeedSync } from '@scure/bip39'; import { wordlist } from '@scure/bip39/wordlists/english.js'; import { HDKey } from '@scure/bip32';
import { p2wpkh, TEST_NETWORK } from '@scure/btc-signer'; import { createBase58check, base58 } from '@scure/base';
import { keccak_256 } from '@noble/hashes/sha3.js'; import { sha256, sha512 } from '@noble/hashes/sha2.js'; import { hmac } from '@noble/hashes/hmac.js'; import { secp256k1 } from '@noble/curves/secp256k1.js'; import { ed25519 } from '@noble/curves/ed25519.js';
const n = +process.argv[2] || 200, words = process.env.TEST_WORDS || generateMnemonic(wordlist), seed = mnemonicToSeedSync(words), root = HDKey.fromMasterSeed(seed), hex = b => Buffer.from(b).toString('hex');
const evm = pub => keccak_256((secp256k1.Point || secp256k1.ProjectivePoint).fromHex(typeof secp256k1.Point?.fromHex === 'function' ? hex(pub) : pub).toBytes(false).slice(1)).slice(-20);
const check = a => { const h = hex(keccak_256(new TextEncoder().encode(a))); return '0x' + [...a].map((c, i) => parseInt(h[i], 16) > 7 ? c.toUpperCase() : c).join(''); };
const sol = i => { let k = hmac(sha512, new TextEncoder().encode('ed25519 seed'), seed); for (const p of [44, 501, i, 0]) { const d = new Uint8Array(37); d.set(k.slice(0, 32), 1); new DataView(d.buffer).setUint32(33, p + 0x80000000); k = hmac(sha512, k.slice(32), d); } return base58.encode(ed25519.getPublicKey(k.slice(0, 32))); };
const all = f => Array.from({ length: n }, (_, i) => f(i)), at = p => root.derive(p).publicKey;
const pool = { btc: all(i => p2wpkh(at(`m/84'/1'/0'/0/${i}`), TEST_NETWORK).address), evm: all(i => check(hex(evm(at(`m/44'/60'/0'/0/${i}`))))), trx: all(i => createBase58check(sha256).encode(Uint8Array.from([0x41, ...evm(at(`m/44'/195'/0'/0/${i}`))]))), sol: all(sol) };
fs.writeFileSync('pool-testnet.json', JSON.stringify(pool));
fs.writeFileSync('test-wallet-words.txt', `TEST WALLET. Only ever use this for free test coins.\n\n${words}\n\nAddress paths\nBitcoin testnet4: m/84'/1'/0'/0/0 and up\nEthereum, Base, Arbitrum, BNB test networks: m/44'/60'/0'/0/0 and up\nTron Nile: m/44'/195'/0'/0/0 and up\nSolana devnet: m/44'/501'/0'/0' and up\n`);
console.log('Made', n, 'addresses per chain:', Object.entries(pool).map(([k, v]) => k + ' ' + v[0]).join(', '));
