// Rules for the newer games. The server (supabase/08_more_games.sql) works out the same results from the same random numbers.
{
const T = window.TABLES, r4 = x => Math.round(x * 1e4 + 1e-6) / 1e4, F = window.Fair;
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
// Every roulette bet: does it win on n, and what it returns for each dollar.
F.ROU = { red: [n => RED.has(n), 2], black: [n => n > 0 && !RED.has(n), 2], even: [n => n > 0 && n % 2 === 0, 2], odd: [n => n % 2 === 1, 2], low: [n => n > 0 && n < 19, 2], high: [n => n > 18, 2], d1: [n => n > 0 && n < 13, 3], d2: [n => n > 12 && n < 25, 3], d3: [n => n > 24, 3], c1: [n => n % 3 === 1, 3], c2: [n => n % 3 === 2, 3], c3: [n => n > 0 && n % 3 === 0, 3] };
for (let i = 0; i < 37; i++) F.ROU['n' + i] = [n => n === i, 36];
F.red = n => RED.has(n);
const deal = (f, n, size) => { const c = Array.from({ length: size }, (_, i) => i), o = []; for (let i = 0; i < n; i++) o.push(c.splice(Math.floor(f[i] * c.length), 1)[0]); return o; };
const pick = (w, f) => { let x = f * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; } return w.length - 1; };
// Line slots: 5 reels, 3 rows, 10 lines. 8 is wild, 9 is a scatter. Three scatters start 10 free spins.
const line = (g, t) => { let win = 0; const hits = []; t.lines.forEach((l, k) => { let s = -1, n = 0; for (let c = 0; c < 5; c++) { const v = g[c * 3 + l[c]]; if (v === 9) break; if (v !== 8) { if (s < 0) s = v; else if (v !== s) break; } n++; } if (s < 0) s = 0; if (n >= 3) { win += t.pay[s][n - 3]; hits.push([k, n, s]); } }); return [win / 10, hits]; };
const lines = (f, t) => { const spins = []; let total = 0; for (let k = 0; k < 11; k++) { const g = Array.from({ length: 15 }, (_, i) => pick(t.w, f[k * 15 + i])), [w, hits] = line(g, t), x = k ? t.free : 1; spins.push({ g, hits, win: r4(w * x) }); total += w * x; if (!k && g.filter(v => v === 9).length < 3) break; } return { spins, mult: r4(total) }; };
// Tumble slots: 6 columns, 5 rows. 8 or more of a kind anywhere pay, clear and refill. 8 is a scatter; a bomb is its multiplier times 100, plus 9.
const tumble = (f, t) => {
  let p = 0, total = 0; const spins = [], sum = t.w.reduce((a, b) => a + b, 0), next = () => { const x = f[p++ % f.length] * sum; let a = 0; for (let i = 0; i < t.w.length; i++) { if (x < a + t.w[i] || i === t.w.length - 1) { if (i < 9) return i; const y = (x - a) / t.w[i] * 100; let b = 0; for (const [m, c] of t.bomb) { b += c; if (y < b) return m * 100 + 9; } return 209; } a += t.w[i]; } };
  for (let k = 0; k <= 8; k++) {
    let g = Array.from({ length: 30 }, next), w = 0; const steps = [], sc = g.filter(v => v === 8).length;
    for (;;) { const n = Array(8).fill(0); g.forEach(v => { if (v < 8) n[v]++; }); const hit = n.map((c, i) => c >= 8 ? i : -1).filter(i => i >= 0); let s = 0; hit.forEach(i => s += t.pay[i][n[i] >= 12 ? 2 : n[i] >= 10 ? 1 : 0]); steps.push({ g: [...g], hit, win: r4(s) }); if (!hit.length) break; w += s; const o = []; for (let c = 0; c < 6; c++) { const keep = g.slice(c * 5, c * 5 + 5).filter(v => !hit.includes(v)), add = []; for (let i = keep.length; i < 5; i++) add.unshift(next()); o.push(...add, ...keep); } g = o; }
    const x = g.reduce((a, v) => a + (v >= 100 ? Math.floor(v / 100) : 0), 0), win = w * (w > 0 && x > 0 ? x : 1); spins.push({ steps, x, win: r4(win) }); total += win; if (!k && sc < 4) break;
  }
  return { spins, mult: r4(total) };
};
// Poker hands, best first. Pays per dollar.
F.HANDS = [['Royal flush', 800], ['Straight flush', 50], ['Four of a kind', 25], ['Full house', 9], ['Flush', 5], ['Straight', 4], ['Three of a kind', 3], ['Two pair', 2], ['Jacks or better', 1]];
F.hand = c => { const r = c.map(x => x % 13).sort((a, b) => a - b), n = Array(13).fill(0); r.forEach(x => n[x]++); const k = [...n].sort((a, b) => b - a), fl = new Set(c.map(x => x / 13 | 0)).size === 1, u = new Set(r).size === 5, hi = u && r.join() === '0,9,10,11,12', st = hi || u && r[4] - r[0] === 4; return fl && hi ? 0 : fl && st ? 1 : k[0] === 4 ? 2 : k[0] === 3 && k[1] === 2 ? 3 : fl ? 4 : st ? 5 : k[0] === 3 ? 6 : k[0] === 2 && k[1] === 2 ? 7 : n.some((x, i) => x === 2 && (i === 0 || i >= 10)) ? 8 : -1; };
F.deck = (f, n) => deal(f, n, 52); F.hiP = r => (r === 0 ? 12 : 13 - r) / 13; F.loP = r => (r === 12 ? 12 : r + 1) / 13; F.PUMP = { easy: 1, medium: 3, hard: 5, expert: 10 };
// How many random numbers a game can use, then the result.
F.need = (g, o) => T.slots[g] ? (T.math[T.slots[g]].bomb ? 900 : 165) : { limbo: 1, wheel: 1, roulette: 1, keno: 10, diamonds: 5, baccarat: 6 }[g];
F.run = (g, o, f, k = F.k()) => {
  if (T.slots[g]) { const t = T.math[T.slots[g]]; return t.bomb ? tumble(f, t) : lines(f, t); }
  if (g === 'limbo') { const point = Math.min(1e6, Math.max(1, Math.floor(k / (1 - f[0])) / 100)); return { point, mult: point >= o.target ? o.target : 0 }; }
  if (g === 'wheel') { const w = T.wheel[o.risk][o.n], i = Math.floor(f[0] * w.length); return { i, mult: w[i] }; }
  if (g === 'keno') { const d = deal(f, 10, 40), hits = o.picks.filter(p => d.includes(p)).length; return { d, hits, mult: T.keno[o.risk][o.picks.length][hits] }; }
  if (g === 'diamonds') { const c = f.slice(0, 5).map(x => Math.floor(x * 7)), n = Array(7).fill(0); c.forEach(x => n[x]++); const s = [...n].sort((a, b) => b - a); return { c, n, mult: s[0] === 5 ? 50 : s[0] === 4 ? 5 : s[0] === 3 ? (s[1] === 2 ? 4 : 3) : s[0] === 2 ? (s[1] === 2 ? 2 : .1) : 0 }; }
  const tot = Object.values(o.bets).reduce((a, b) => a + b, 0), out = q => { let p = 0; for (const [b, a] of Object.entries(o.bets)) p += a * q(b); return { ret: p, mult: tot > 0 ? r4(p / tot) : 0 }; };
  if (g === 'roulette') { const n = Math.floor(f[0] * 37); return { n, ...out(b => F.ROU[b][0](n) ? F.ROU[b][1] : 0) }; }
  if (g === 'baccarat') { const c = f.slice(0, 6).map(x => Math.floor(x * 52)), v = x => { const r = x % 13 + 1; return r > 9 ? 0 : r; }, P = [c[0], c[2]], B = [c[1], c[3]], s = h => h.reduce((a, x) => a + v(x), 0) % 10; if (s(P) < 8 && s(B) < 8) { let t = -1, i = 4; if (s(P) < 6) { P.push(c[i++]); t = v(P[2]); } const b = s(B); if (t < 0 ? b < 6 : b < 3 || b === 3 && t !== 8 || b === 4 && t > 1 && t < 8 || b === 5 && t > 3 && t < 8 || b === 6 && t > 5 && t < 8) B.push(c[i]); } const p = s(P), b = s(B), w = p > b ? 'p' : b > p ? 'b' : 't'; return { P, B, p, b, w, ...out(x => w === 't' ? (x === 't' ? 9 : 1) : x === w ? (x === 'b' ? 1.95 : 2) : 0) }; }
};
// Blackjack side bets, settled from the first three cards. Returns what each dollar pays back.
F.pairs = (a, b) => a % 13 !== b % 13 ? [0] : a === b ? [22, 'Perfect pair'] : (a / 13 | 0) % 2 === (b / 13 | 0) % 2 ? [13, 'Coloured pair'] : [7, 'Mixed pair'];
F.plus3 = (a, b, c) => { const r = [a, b, c].map(x => x % 13).sort((x, y) => x - y), fl = new Set([a, b, c].map(x => x / 13 | 0)).size === 1, tr = r[0] === r[2], st = !tr && (r[1] === r[0] + 1 && r[2] === r[1] + 1 || r[0] === 0 && r[1] === 11 && r[2] === 12); return tr && fl ? [101, 'Suited trips'] : st && fl ? [41, 'Straight flush'] : tr ? [31, 'Three of a kind'] : st ? [10, 'Straight'] : fl ? [6, 'Flush'] : [0]; };
}
