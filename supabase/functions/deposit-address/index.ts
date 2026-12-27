// Makes a player's own deposit address the first time they need it, and checks it every time after that.
// It only holds public keys (keys.ts), so it can make addresses but can't spend from them.
import { HDKey } from "npm:@scure/bip32@2.5.0";
import { p2wpkh, TEST_NETWORK } from "npm:@scure/btc-signer@2.5.0";
import { base58, createBase58check } from "npm:@scure/base@2.5.1";
import { keccak_256 } from "npm:@noble/hashes@2.5.1/sha3.js";
import { sha256 } from "npm:@noble/hashes@2.5.1/sha2.js";
import { secp256k1 } from "npm:@noble/curves@2.5.2/secp256k1.js";
import { ed25519 } from "npm:@noble/curves@2.5.2/ed25519.js";
import { KEYS, SITES } from "./keys.ts";

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const child = (x: string, i: number) => HDKey.fromExtendedKey(x).derive(`m/0/${i}`).publicKey!;
const evm = (pub: Uint8Array) => keccak_256(secp256k1.Point.fromHex(hex(pub)).toBytes(false).slice(1)).slice(-20);
const check = (a: string) => { const h = hex(keccak_256(new TextEncoder().encode(a))); return "0x" + [...a].map((c, i) => parseInt(h[i], 16) > 7 ? c.toUpperCase() : c).join(""); };
const derive: Record<string, (i: number) => string> = {
  btc: (i) => p2wpkh(child(KEYS.btc, i), TEST_NETWORK).address!,
  evm: (i) => check(hex(evm(child(KEYS.evm, i)))),
  trx: (i) => createBase58check(sha256).encode(Uint8Array.from([0x41, ...evm(child(KEYS.trx, i))])),
};
// Solana can't make addresses from a public key, so each one gets a fresh key that is sealed at once. Only the owner's words open it.
const seal = async (secret: Uint8Array) => {
  const e = secp256k1.utils.randomSecretKey(), key = await crypto.subtle.importKey("raw", sha256(secp256k1.getSharedSecret(e, Uint8Array.from(KEYS.box.match(/../g)!.map((x) => parseInt(x, 16))))), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, secret)); return [secp256k1.getPublicKey(e), iv, c].map(hex).join(".");
};
const URL_ = Deno.env.get("SUPABASE_URL")!, ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = async (f: string, a: unknown) => { const r = await fetch(`${URL_}/rest/v1/rpc/${f}`, { method: "POST", headers: { apikey: ROLE, Authorization: `Bearer ${ROLE}`, "Content-Type": "application/json" }, body: JSON.stringify(a) }); if (!r.ok) throw new Error(`${f} ${r.status} ${(await r.text()).slice(0, 200)}`); return r.json(); };

Deno.serve(async (q) => {
  const o = q.headers.get("Origin") ?? "", H = { "Access-Control-Allow-Origin": SITES.includes(o) ? o : SITES[0], "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST", Vary: "Origin", "Content-Type": "application/json" };
  const say = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });
  if (q.method === "OPTIONS") return new Response(null, { headers: H }); if (q.method !== "POST") return say({ error: "Not allowed." }, 405);
  try {
    const who = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: ROLE, Authorization: q.headers.get("Authorization") ?? "" } }); if (!who.ok) return say({ error: "Log in first." }, 401); const { id } = await who.json(); if (!id) return say({ error: "Log in first." }, 401);
    const { coin, net } = await q.json(); if (typeof coin !== "string" || typeof net !== "string") return say({ error: "Pick a coin." }, 400);
    const w = await db("wallet_open", { uid: id, c: coin, net }); if (!w) return say({ error: "That coin isn’t available yet." }, 400);
    if (w.address) { if (derive[w.kind] && (w.idx == null || derive[w.kind](Number(w.idx)) !== w.address)) { console.error("ADDRESS MISMATCH", id, w.kind); return say({ error: "Deposits are paused while we check something. Don’t send anything yet." }, 500); } return say({ address: w.address }); }
    let a: string, box: string | null = null; if (w.kind === "sol") { const s = ed25519.utils.randomSecretKey(); a = base58.encode(ed25519.getPublicKey(s)); box = await seal(s); s.fill(0); } else a = derive[w.kind](Number(w.idx));
    return say({ address: await db("wallet_save", { uid: id, k: w.kind, n: w.idx, a, box }) });
  } catch (e) { console.error(e); return say({ error: "Couldn’t make your address. Try again." }, 500); }
});
