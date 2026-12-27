// Provably fair results. Every result comes from HMAC-SHA256(serverSeed, "clientSeed:nonce:block").
// When you connect a backend, run this on the server and keep serverSeed secret until it is rotated.
window.Fair = {
  hex: b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''),
  seed(n = 32) { return this.hex(crypto.getRandomValues(new Uint8Array(n))); },
  async sha(s) { return this.hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); },
  async floats(server, client, nonce, count) {
    const enc = new TextEncoder(), out = [];
    const key = await crypto.subtle.importKey('raw', enc.encode(server), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    for (let block = 0; out.length < count; block++) {
      const v = new DataView(await crypto.subtle.sign('HMAC', key, enc.encode(`${client}:${nonce}:${block}`)));
      for (let i = 0; i < 32 && out.length < count; i += 4) out.push(v.getUint32(i) / 2 ** 32);
    }
    return out;
  },
  // Turning random numbers into game results. k is 99 with a 1% house edge.
  k: () => Math.round((1 - CONFIG.edge) * 10000) / 100,
  crash: f => Math.min(1e6, Math.max(1, Math.floor(Fair.k() / (1 - f)) / 100)),
  dice: f => Math.floor(f * 10000) / 100,
  plinko: (fs, rows) => fs.slice(0, rows).map(f => (f < 0.5 ? 0 : 1)),
  board: (rows, risk) => { const h = CONFIG.plinko[risk][rows]; return Array.from({ length: rows + 1 }, (_, i) => +h[h.length > rows ? i : Math.min(i, rows - i)]); },
  mines(fs, count) { const c = Array.from({ length: 25 }, (_, i) => i), out = []; for (let i = 0; i < count; i++) out.push(c.splice(Math.floor(fs[i] * c.length), 1)[0]); return out; },
  minesMult(count, open) { let m = Fair.k() / 100; for (let i = 0; i < open; i++) m *= (25 - i) / (25 - count - i); return open ? Math.floor(m * 100) / 100 : 1; },
  diceMult: over => Math.floor(Fair.k() * 100 / (100 - over) + 1e-9) / 100,
  // Chicken: 20 lanes, some with a car coming. Each safe lane raises the payout.
  DANGER: { easy: 1, medium: 3, hard: 5, expert: 10 },
  cars(fs, d) { const c = Array.from({ length: 20 }, (_, i) => i), out = []; for (let i = 0; i < d; i++) out.push(c.splice(Math.floor(fs[i] * c.length), 1)[0]); return out; },
  chickenMult(d, n) { if (!n) return 1; let m = 1 - CONFIG.chickenEdge; for (let i = 0; i < n; i++) m *= (20 - i) / (20 - d - i); return Math.round(m * 100 + 1e-7) / 100; },
  // Packs: the dollar range and chance of each tier, and how far values lean to the low end so the average lands on the payback.
  pack(t, s) {
    const b = s.bands.map(([w, lo, hi]) => ({ w: +w, lo: lo == null ? t.min : lo * t.price, hi: hi == null ? t.max : hi * t.price })), W = b.reduce((a, x) => a + x.w, 0), L = b.reduce((a, x) => a + x.w * x.lo, 0) / W, R = b.reduce((a, x) => a + x.w * (x.hi - x.lo), 0) / W, gap = s.payback * t.price - L, k = gap <= 0 ? 60 : Math.min(60, Math.max(0, R / gap - 1)), on = b.filter(x => x.w > 0);
    return { bands: b.map(x => ({ ...x, pct: x.w / W * 100 })), k, back: (L + R / (k + 1)) / t.price * 100, min: Math.min(...on.map(x => x.lo)), max: Math.max(...on.map(x => x.hi)) };
  },
  pick(f, items) { const t = items.reduce((s, i) => s + i.w, 0); let x = f * t; for (const i of items) if ((x -= i.w) < 0) return i; return items[items.length - 1]; },
};
