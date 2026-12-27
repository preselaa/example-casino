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
  // Towers: 9 floors. Level is tiles on a floor, then how many are bad.
  TOWER: { easy: [4, 1], medium: [3, 1], hard: [2, 1], expert: [3, 2], master: [4, 3] },
  tower(fs, [t, z]) { const out = []; for (let r = 0; r < 9; r++) { const c = Array.from({ length: t }, (_, i) => i); for (let i = 0; i < z; i++) out.push(r * 4 + c.splice(Math.floor(fs[r * z + i] * c.length), 1)[0]); } return out; },
  towerMult([t, z], n) { return n ? Math.round((1 - CONFIG.towersEdge) * (t / (t - z)) ** n * 100 + 1e-7) / 100 : 1; },
  // Packs: the dollar range and chance of each tier, and how far values lean to the low end so the average lands on the payback.
  pack(t, s) {
    const b = s.bands.map(([w, lo, hi]) => ({ w: +w, lo: lo == null ? t.min : lo * t.price, hi: hi == null ? t.max : hi * t.price })), W = b.reduce((a, x) => a + x.w, 0), L = b.reduce((a, x) => a + x.w * x.lo, 0) / W, R = b.reduce((a, x) => a + x.w * (x.hi - x.lo), 0) / W, gap = s.payback * t.price - L, k = gap <= 0 ? 60 : Math.min(60, Math.max(0, R / gap - 1)), on = b.filter(x => x.w > 0);
    return { bands: b.map(x => ({ ...x, pct: x.w / W * 100 })), k, back: (L + R / (k + 1)) / t.price * 100, min: Math.min(...on.map(x => x.lo)), max: Math.max(...on.map(x => x.hi)) };
  },
  pick(f, items) { const t = items.reduce((s, i) => s + i.w, 0); let x = f * t; for (const i of items) if ((x -= i.w) < 0) return i; return items[items.length - 1]; },
};

// Blackjack rules, the same as supabase/06_blackjack_towers.sql. A card is 0 to 51: card % 13 is the rank (0 is an ace), card / 13 the suit.
window.BJ = {
  total: c => { let t = 0, a = false; for (const x of c) { t += Math.min(x % 13 + 1, 10); a ||= x % 13 === 0; } return a && t <= 11 ? t + 10 : t; },
  soft(c) { let t = 0; for (const x of c) t += Math.min(x % 13 + 1, 10); return c.some(x => x % 13 === 0) && t <= 11; },
  start(f) { const k = f.map(x => Math.floor(x * 52)), s = { k, i: 4, d: [k[1], k[3]], h: [{ c: [k[0], k[2]], x: 1, done: false }], a: 0, ins: null }; s.ph = k[1] % 13 === 0 ? 'ins' : this.total(s.d) === 21 || this.total(s.h[0].c) === 21 ? 'end' : 'play'; if (s.ph !== 'ins') this.next(s); return s; },
  cost(s, m) { const h = s.h[s.a]; if (s.ph === 'ins') { if (!['insure', 'skip'].includes(m)) throw new Error('Choose insurance first.'); return m === 'insure' ? .5 : 0; } if (m === 'double' && h.c.length !== 2) throw new Error('You can only double on two cards.'); if (m === 'split' && !this.pair(s)) throw new Error('You can only split a pair, once.'); return m === 'double' || m === 'split' ? 1 : 0; },
  pair: s => s.h.length === 1 && s.h[0].c.length === 2 && Math.min(s.h[0].c[0] % 13, 9) === Math.min(s.h[0].c[1] % 13, 9),
  act(s, m) {
    if (s.ph === 'ins') { s.ins = m === 'insure'; s.ph = this.total(s.d) === 21 || this.total(s.h[0].c) === 21 ? 'end' : 'play'; return this.next(s); }
    const h = s.h[s.a], T = c => this.total(c);
    if (m === 'hit') { h.c.push(s.k[s.i++]); h.done = T(h.c) >= 21; } else if (m === 'stand') h.done = true; else if (m === 'double') { h.c.push(s.k[s.i++]); h.x = 2; h.done = true; }
    else if (m === 'split') { const [a, b] = h.c, ace = a % 13 === 0, x = [a, s.k[s.i]], y = [b, s.k[s.i + 1]]; s.i += 2; s.h = [{ c: x, x: 1, done: ace || T(x) === 21 }, { c: y, x: 1, done: ace || T(y) === 21 }]; }
    return this.next(s);
  },
  next(s) {
    if (s.ph === 'play') { const i = s.h.findIndex(h => !h.done); if (i >= 0) { s.a = i; return s; } }
    const T = c => this.total(c), nat = s.h.length === 1 && s.h[0].c.length === 2 && T(s.h[0].c) === 21, dn = T(s.d) === 21; if (!nat && !dn && s.h.some(h => T(h.c) <= 21)) while (T(s.d) < 17) s.d.push(s.k[s.i++]);
    const dt = T(s.d); s.w = s.h.reduce((w, h) => { const t = T(h.c); return w + (t > 21 ? 0 : nat ? (dn ? 1 : 2.5) : dn ? 0 : dt > 21 || t > dt ? 2 * h.x : t === dt ? h.x : 0); }, 0) + (s.ins && dn ? 1.5 : 0); s.ph = 'done'; return s;
  },
  staked: s => s.h.reduce((a, h) => a + h.x, 0) + (s.ins ? .5 : 0),
  view: s => ({ ph: s.ph, d: s.ph === 'done' ? [...s.d] : [s.d[0]], h: s.h.map(h => ({ c: [...h.c], x: h.x, done: h.done })), a: s.a, ins: s.ins, done: s.ph === 'done' }),
};
