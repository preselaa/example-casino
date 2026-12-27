// Prints the public keys the deposit-address function needs. Run it offline: TEST_WORDS="..." node public-keys.mjs
// Add "open <sealed text>" to unlock one Solana address, using the sealed text from the wallet_pool table.
import { mnemonicToSeedSync } from '@scure/bip39'; import { HDKey } from '@scure/bip32'; import { base58 } from '@scure/base'; import { secp256k1 } from '@noble/curves/secp256k1.js'; import { ed25519 } from '@noble/curves/ed25519.js'; import { sha256 } from '@noble/hashes/sha2.js';
const root = HDKey.fromMasterSeed(mnemonicToSeedSync(process.env.TEST_WORDS)), box = root.derive("m/44'/501'/900'/0/0"), un = h => Uint8Array.from(Buffer.from(h, 'hex'));
if (process.argv[2] === 'open') {
  const [p, iv, c] = process.argv[3].split('.').map(un), k = await crypto.subtle.importKey('raw', sha256(secp256k1.getSharedSecret(box.privateKey, p)), 'AES-GCM', false, ['decrypt']), s = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, k, c)), pub = ed25519.getPublicKey(s);
  console.log('Address', base58.encode(pub), '\nPrivate key for a Solana wallet', base58.encode(Uint8Array.from([...s, ...pub])));
} else console.log(JSON.stringify({ btc: root.derive("m/84'/1'/0'").publicExtendedKey, evm: root.derive("m/44'/60'/0'").publicExtendedKey, trx: root.derive("m/44'/195'/0'").publicExtendedKey, box: Buffer.from(box.publicKey).toString('hex') }));
