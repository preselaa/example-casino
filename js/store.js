// Demo version of Store: keeps everything in this browser, so the site works with no backend.
// js/store-supabase.js has the same methods and takes over once Supabase is set up (see README.md).
{
const KEY = 'casino-local-v3', DAY = 864e5, C = CONFIG;
let mem = null, subs = [];
const load = () => { try { mem = JSON.parse(localStorage.getItem(KEY)) } catch { } if (!mem || !mem.users) mem = { users: {}, session: null }; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch { } subs.forEach(f => f()); };
load();
const mask = n => n.slice(0, 2) + '***' + n.slice(-1), weekStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return +d; };
const fail = m => { throw new Error(m); };
const me = () => mem.users[mem.session] || null;
const need = () => me() || fail('Log in first.');
const today = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const uid = () => Fair.seed(5);
const cfg = id => C.coins.find(c => c.id === id);
const money = n => Math.round(n * 100) / 100;
const credit = (u, usd, id = u.coin) => { u.bal[id] = (u.bal[id] || 0) + usd / cfg(id).rate; };
const log = (u, type, usd, id, note, status = 'Complete') => { u.tx.unshift({ id: uid(), t: Date.now(), type, usd, coin: id, note, status }); u.tx.length = Math.min(u.tx.length, 100); };
const grant = (u, r, why) => {
  if (r.packs) u.packs += r.packs;
  if (r.usd) { credit(u, r.usd); log(u, 'Bonus', r.usd, u.coin, why); }
};
const level = u => C.levels.reduce((a, l, i) => u.xp >= l.at ? i : a, 0);
const sum = u => Object.entries(u.bal).reduce((s, [k, v]) => s + v * cfg(k).rate, 0);
const blank = (email, name) => ({ id: uid(), email, name, created: Date.now(), coin: 'BTC', bal: {}, packs: 0, xp: 0, bonus: null, firstDeposit: false, streak: { n: 0, day: null }, wheelDay: null, loss: 0, cashAt: 0, claimed: [0], promos: [], vault: [], unopened: [], bets: [], tx: [], limit: null, breakUntil: 0 });
const newFair = async () => { const server = Fair.seed(); return { server, hash: await Fair.sha(server), client: Fair.seed(6), nonce: 0, last: null }; };
const random = async (u, n) => { const f = u.fair, nonce = f.nonce++; return { floats: await Fair.floats(f.server, f.client, nonce, n), nonce }; };

const pay = (u, id, amount) => { const b = u.bets.find(b => b.id === id), p = b?.stake > 0 ? Math.min(C.maxWin, Math.floor(amount * 100 + 1e-6) / 100) : 0; /* a $0 bet always pays $0 */ if (b) b.pay = p; credit(u, p, b?.coin); u.loss -= p; return p; };
const sync = u => {
  const r = u.open?.crash; if (!r) return null; const t = (Date.now() - r.t) / 1000, m = Math.exp(Math.min(100, t * .16)), end = out => { delete u.open.crash; return { done: true, id: r.id, point: r.point, out, pay: pay(u, r.id, r.stake * (out || 0)) }; };
  return r.auto && r.auto <= r.point && m >= r.auto ? end(r.auto) : m >= r.point ? end(null) : { done: false, id: r.id, elapsed: t };
};

window.Store = {
  packTiers: () => C.packs, packStyles: () => C.packStyles,
  wins: async () => Object.values(mem.users).flatMap(u => u.bets.filter(b => b.stake > 0 && b.pay > b.stake).map(b => ({ game: b.game, name: mask(u.name), pay: b.pay, mult: b.pay / b.stake, coin: b.coin, tier: b.tier, t: b.t }))).sort((a, b) => b.t - a.t).slice(0, 20),
  race: async () => Object.values(mem.users).map(u => ({ name: u === me() ? u.name : mask(u.name), me: u === me(), usd: u.bets.filter(b => b.t > weekStart()).reduce((s, b) => s + b.stake, 0) })).filter(r => r.usd > 0).sort((a, b) => b.usd - a.usd),
  init: async () => { },
  ready: true,
  CASES: [
    { id: 'starter', name: 'Starter case', cost: 10, a: '#12c98a', b: '#056a63', items: [{ w: 45, usd: 3 }, { w: 30, usd: 7 }, { w: 14, usd: 12 }, { w: 9.5, usd: 25 }, { w: 1.5, prize: 'sealed' }] },
    { id: 'tech', name: 'Tech case', cost: 90, a: '#2f8bff', b: '#1733b8', items: [{ w: 50, usd: 40 }, { w: 30, usd: 80 }, { w: 13.5, prize: 'buds' }, { w: 4.5, prize: 'headset' }, { w: 1.6, prize: 'console' }, { w: 0.4, prize: 'phone' }] },
    { id: 'style', name: 'Style case', cost: 140, a: '#ff4fa0', b: '#8a1290', items: [{ w: 52, usd: 65 }, { w: 30, usd: 120 }, { w: 14, prize: 'shoe' }, { w: 3.2, prize: 'watch' }, { w: 0.8, prize: 'bag' }] },
  ],
  onChange: f => subs.push(f),
  get user() { return me(); },
  coin: cfg,
  usd: (u = me()) => u ? Math.max(0, (u.bal[u.coin] || 0) * cfg(u.coin).rate - (Store.hold[u.coin] || 0)) : 0,
  total: () => me() ? Math.max(0, sum(me()) - Object.values(Store.hold).reduce((a, b) => a + b, 0)) : 0,
  level: () => me() ? level(me()) : 0,

  /* ----- accounts ----- */
  checkSignUp({ email, name, password, adult }) {
    if (!/^\S+@\S+\.\S+$/.test(email)) fail('Enter a full email address, like name@example.com.');
    if (!/^[\w-]{3,16}$/.test(name)) fail('Usernames are 3 to 16 letters, numbers, - or _.');
    if (password.length < 8) fail('Use at least 8 characters for the password.');
    if (!adult) fail(`Confirm that you are ${C.minAge} or older to continue.`);
  },
  async signUp({ email, name, password, adult }) {
    email = email.trim().toLowerCase(); name = name.trim(); this.checkSignUp({ email, name, password, adult });
    if (Object.values(mem.users).some(u => u.email === email)) fail('That email already has an account. Log in instead.');
    if (Object.values(mem.users).some(u => u.name.toLowerCase() === name.toLowerCase())) fail('That username is taken. Try another.');
    const u = blank(email, name); u.salt = Fair.seed(8); u.hash = await Fair.sha(u.salt + password); u.fair = await newFair();
    mem.users[u.id] = u; mem.session = u.id; save(); return u;
  },
  async logIn({ email, password }) {
    const u = Object.values(mem.users).find(u => u.email === email.trim().toLowerCase());
    if (!u || !u.hash || await Fair.sha(u.salt + password) !== u.hash) fail("That email and password don't match an account.");
    mem.session = u.id; save(); return u;
  },
  async useExample() {
    let u = Object.values(mem.users).find(u => u.example);
    if (!u) {
      u = blank('example@demo.test', 'ExamplePlayer'); u.example = true; u.fair = await newFair(); u.firstDeposit = true;
      u.bal = { BTC: 0.0124, ETH: 0.21, SOL: 3.4, XRP: 150, USDT: 420, XMR: 0.6 }; u.packs = 0; u.xp = 1840; u.claimed = [0, 1]; u.loss = 86;
      u.bonus = { amount: 100, need: 2000, done: 1240 };
      u.streak = { n: 3, day: today(Date.now() - DAY) };
      [['Deposit', 250, 'USDT', 'Tron'], ['Deposit', 620, 'BTC', 'Bitcoin'], ['Withdrawal', -120, 'SOL', 'Solana']].forEach((x, i) => u.tx.push({ id: uid(), t: Date.now() - (i + 1) * DAY * .7, type: x[0], usd: x[1], coin: x[2], note: x[3], status: 'Complete' }));
      [['crash', 20, 47], ['mines', 10, 0], ['plinko', 5, 20], ['dice', 25, 49.5], ['crash', 15, 0]].forEach((x, i) => u.bets.push({ id: uid(), t: Date.now() - (i + 1) * 36e5, game: x[0], stake: x[1], pay: x[2], coin: 'BTC' }));
      const slab = PRIZES.find(p => p.id === 'slab');
      u.vault.push({ id: uid(), kind: 'prize', ref: 'slab', name: slab.name, usd: slab.price * .8, state: 'Kept' }, { id: uid(), kind: 'card', ref: 'Emberfox', name: 'Emberfox', rarity: 'uncommon', worth: 0, usd: 14, tier: 'signature', state: 'Kept' });
      mem.users[u.id] = u;
    }
    mem.session = u.id; save(); return u;
  },
  async resetPassword({ email, password }) {
    const u = Object.values(mem.users).find(u => u.email === email.trim().toLowerCase() && !u.example);
    if (!u) fail('No account on this device uses that email.');
    if (password.length < 8) fail('Use at least 8 characters for the password.');
    u.salt = Fair.seed(8); u.hash = await Fair.sha(u.salt + password); save();
  },
  logOut() { mem.session = null; save(); },
  deleteAccount() { const u = need(); delete mem.users[u.id]; mem.session = null; save(); },

  /* ----- wallet ----- */
  setCoin(id) { need().coin = id; save(); },
  // A payment request with a timer. It never adds balance by itself.
  prices: async () => ({ live: false, coins: Object.fromEntries(C.coins.map(c => [c.id, { usd: c.rate, change: 0 }])) }),
  async startPayment({ coin, net, usd }) {
    const u = need(); usd = money(+usd); u.pays ||= [];
    if (!(usd >= 10)) fail('The smallest deposit is $10.'); if (usd > 10000) fail('The biggest deposit is $10,000.');
    if (u.limit && usd > u.limit) fail(`That goes over your daily deposit limit of $${u.limit}.`);
    if (u.pays.filter(p => p.status === 'waiting' && p.end > Date.now()).length >= 3) fail('Finish or cancel an open payment first.');
    const x = { id: uid(), coin, net, usd, amount: Math.ceil(usd / cfg(coin).rate * 1e8) / 1e8, rate: cfg(coin).rate, address: `EXAMPLE-${coin}-${Fair.seed(5).toUpperCase()}-DO-NOT-SEND`, status: 'waiting', t: Date.now(), end: Date.now() + 18e5 };
    u.pays.unshift(x); u.pays.length = Math.min(10, u.pays.length); save(); return { ...x, left: 1800 };
  },
  payments: async () => (me()?.pays || []).map(p => ({ ...p, left: Math.max(0, (p.end - Date.now()) / 1000), status: p.status === 'waiting' && p.end <= Date.now() ? 'expired' : p.status })),
  async cancelPayment(id) { const p = need().pays.find(p => p.id === id); if (p) p.status = 'cancelled'; save(); },
  async withdraw({ coin, net, usd, address }) {
    const u = need(); usd = money(+usd);
    if (!(usd >= 10)) fail('The smallest withdrawal is $10.'); const w = this.payout(); if (!w.dep) fail('Make a deposit before you withdraw.'); if (!w.ok) fail(`Bet $${(w.need - w.done).toFixed(2)} more to unlock withdrawals.`);
    if (address.trim().length < 6) fail('Enter where to send it.');
    const have = (u.bal[coin] || 0) * cfg(coin).rate;
    if (usd > have + 0.004) fail(`You have $${have.toFixed(2)} in ${coin}.`);
    u.bal[coin] = Math.max(0, u.bal[coin] - usd / cfg(coin).rate); log(u, 'Withdrawal', -usd, coin, net, 'Pending'); save();
  },

  /* ----- games: play() takes the stake and decides the result; landed() shows the winnings ----- */
  hold: {},
  async play(game, stake, o = {}) {
    const u = need(); stake = money(+stake); u.open ||= {};
    if (u.breakUntil > Date.now()) fail(`You're on a break until ${new Date(u.breakUntil).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.`);
    if (!(stake >= 0)) fail('Enter a bet of $0 or more.');
    if (stake > 10000) fail('The biggest bet is $10,000.');
    if (game === 'crash') sync(u);
    if (u.open[game]) fail('Finish your open round first.');
    if (stake > this.usd(u) + 0.004) fail(`Not enough ${u.coin}. Deposit or switch coins.`);
    u.bal[u.coin] = Math.max(0, u.bal[u.coin] - stake / cfg(u.coin).rate);
    const { floats: f, nonce } = await random(u, game === 'plinko' ? o.rows : game === 'mines' ? o.count : game === 'chicken' ? Fair.DANGER[o.level] : game === 'blackjack' ? 44 : game === 'towers' ? 9 * Fair.TOWER[o.level][1] : 1), bet = { id: uid(), t: Date.now(), game, stake, pay: 0, coin: u.coin, nonce };
    u.bets.unshift(bet); u.bets.length = Math.min(u.bets.length, 100);
    u.xp += stake; u.loss += stake;
    let unlocked = 0;
    if (u.bonus) { u.bonus.done += stake; if (u.bonus.done >= u.bonus.need) { unlocked = u.bonus.amount; credit(u, unlocked); log(u, 'Bonus', unlocked, u.coin, 'Welcome match'); u.bonus = null; } }
    let r = { id: bet.id, coin: u.coin, unlocked };
    if (game === 'dice') { const roll = Fair.dice(f[0]), mult = roll >= o.over ? Fair.diceMult(o.over) : 0; Object.assign(r, { roll, mult, pay: pay(u, bet.id, stake * mult) }); }
    if (game === 'plinko') { const path = Fair.plinko(f, o.rows), slot = path.reduce((a, b) => a + b, 0), mult = Fair.board(o.rows, o.risk)[slot]; Object.assign(r, { path, slot, mult, pay: pay(u, bet.id, stake * mult) }); }
    if (game === 'mines') u.open.mines = { id: bet.id, stake, mines: Fair.mines(f, o.count), count: o.count, opened: [], mult: 1 };
    if (game === 'chicken') u.open.chicken = { id: bet.id, stake, mines: Fair.cars(f, Fair.DANGER[o.level]), count: Fair.DANGER[o.level], opened: [], mult: 1 };
    if (game === 'towers') u.open.towers = { id: bet.id, stake, mines: Fair.tower(f, Fair.TOWER[o.level]), cfg: Fair.TOWER[o.level][0] * 10 + Fair.TOWER[o.level][1], opened: [], mult: 1 };
    if (game === 'blackjack') { const s = BJ.start(f); u.open.blackjack = { id: bet.id, stake, coin: u.coin, s, view: BJ.view(s) }; Object.assign(r, this._bjEnd(u)); }
    if (game === 'crash') u.open.crash = { id: bet.id, stake, auto: o.auto || null, point: Fair.crash(f[0]), t: Date.now() };
    if (r.pay) this.hold[r.coin] = (this.hold[r.coin] || 0) + r.pay;
    save(); return r;
  },
  landed(r) { if (r.pay) this.hold[r.coin] = Math.max(0, this.hold[r.coin] - r.pay); save(); },
  async minesOpen(cell) {
    const u = need(), r = u.open?.mines; if (!r) fail('Place a bet first.'); if (r.opened.includes(cell)) fail('Pick another tile.');
    const end = (mult, mine) => { delete u.open.mines; const p = pay(u, r.id, r.stake * mult); save(); return { done: true, mine, mines: r.mines, mult, pay: p }; };
    if (r.mines.includes(cell)) return end(0, true);
    r.opened.push(cell); r.mult = Fair.minesMult(r.count, r.opened.length); if (r.opened.length === 25 - r.count) return end(r.mult, false);
    save(); return { done: false, mine: false, mult: r.mult, next: Fair.minesMult(r.count, r.opened.length + 1) };
  },
  async minesCash() { const u = need(), r = u.open?.mines; if (!r?.opened.length) fail('Open a tile first.'); delete u.open.mines; const p = pay(u, r.id, r.stake * r.mult); save(); return { done: true, mines: r.mines, mult: r.mult, pay: p }; },
  async towersPick(col) {
    const u = need(), r = u.open?.towers; if (!r) fail('Place a bet first.'); const c = [r.cfg / 10 | 0, r.cfg % 10], n = r.opened.length, e = n * 4 + col, end = (hit, mult) => { delete u.open.towers; const p = pay(u, r.id, r.stake * mult); save(); return { done: true, hit, bad: r.mines, mult, pay: p }; };
    if (r.mines.includes(e)) return end(true, 0); r.opened.push(e); r.mult = Fair.towerMult(c, n + 1); if (n === 8) return end(false, r.mult); save(); return { done: false, hit: false, mult: r.mult };
  },
  async towersCash() { const u = need(), r = u.open?.towers; if (!r?.opened.length) fail('Climb a floor first.'); delete u.open.towers; const p = pay(u, r.id, r.stake * r.mult); save(); return { done: true, bad: r.mines, mult: r.mult, pay: p }; },
  _bjEnd(u) { const r = u.open.blackjack, v = r.view = BJ.view(r.s); if (!v.done) return v; const b = u.bets.find(b => b.id === r.id); delete u.open.blackjack; const p = pay(u, r.id, r.stake * r.s.w); if (p) this.hold[r.coin] = (this.hold[r.coin] || 0) + p; return { ...v, coin: r.coin, pay: p, mult: b?.stake > 0 ? Math.round(p / b.stake * 100) / 100 : r.s.w / BJ.staked(r.s) }; },
  async bjAct(m) {
    const u = need(), r = u.open?.blackjack; if (!r) fail('Deal a hand first.'); let c; try { c = money(BJ.cost(r.s, m) * r.stake); } catch (e) { fail(e.message); }
    if (c > 0) { const have = (u.bal[r.coin] || 0) * cfg(r.coin).rate; if (c > have + .004) fail(`Not enough ${r.coin} for that.`); u.bal[r.coin] -= c / cfg(r.coin).rate; const b = u.bets.find(b => b.id === r.id); b.stake += c; u.xp += c; u.loss += c; }
    BJ.act(r.s, m); const o = this._bjEnd(u); save(); return o;
  },
  async chickenGo() {
    const u = need(), r = u.open?.chicken; if (!r) fail('Place a bet first.'); const lane = r.opened.length;
    if (r.mines.includes(lane)) { delete u.open.chicken; pay(u, r.id, 0); save(); return { done: true, hit: true, lane, mult: 0, pay: 0 }; }
    r.opened.push(lane); r.mult = Fair.chickenMult(r.count, lane + 1);
    if (lane + 1 === 20 - r.count) { delete u.open.chicken; const p = pay(u, r.id, r.stake * r.mult); save(); return { done: true, hit: false, lane, mult: r.mult, pay: p }; }
    save(); return { done: false, hit: false, lane, mult: r.mult };
  },
  async chickenCash() { const u = need(), r = u.open?.chicken; if (!r?.opened.length) fail('Cross a lane first.'); delete u.open.chicken; const p = pay(u, r.id, r.stake * r.mult); save(); return { done: true, mult: r.mult, pay: p }; },
  async crashPoll() { const r = sync(need()); if (r?.done) save(); return r; },
  async crashCash() { const u = need(), s = sync(u); if (!s || s.done) { save(); return s; } const r = u.open.crash, out = Math.min(r.point, Math.floor(Math.exp((Date.now() - r.t) / 1000 * .16) * 100) / 100); delete u.open.crash; const p = pay(u, r.id, r.stake * out); save(); return { done: true, id: r.id, point: r.point, out, pay: p }; },

  /* ----- rewards ----- */
  _charge(u, a, type, note) {
    if (u.breakUntil > Date.now()) fail("You're on a break right now.");
    if (a > this.usd(u) + 0.004) fail(`Not enough ${u.coin}. Deposit or switch coins.`);
    u.bal[u.coin] = Math.max(0, u.bal[u.coin] - a / cfg(u.coin).rate); u.xp += a; log(u, type, -a, u.coin, note);
  },
  _record(u, game, stake, paid, tier) { u.bets.unshift({ id: uid(), t: Date.now(), game, stake, pay: paid, coin: u.coin, tier }); },
  async buyPacks(tid, style = 'normal', qty = 1) {
    const u = need(), t = C.packs.find(t => t.id === tid); u.unopened ||= [];
    if (!(qty >= 1 && qty <= 10)) fail('Buy 1 to 10 packs at a time.'); if (u.unopened.length + qty > 50) fail('Open some of your waiting packs first.');
    this._charge(u, t.price * qty, 'Pack', qty > 1 ? `${qty} ${t.name} packs` : t.name + ' pack');
    const ids = Array.from({ length: qty }, () => { const id = uid(); u.unopened.push({ id, tier: tid, style, paid: t.price }); return id; }); save(); return ids;
  },
  async openPacks(ids) { const out = []; for (let i = 0; i < ids.length; i++) out.push(await this.openPack(ids[i], i)); return out; },
  // Ten packs are dealt at once. The one the player picks (slot 0 to 9) decides the card.
  deal(tid, sid, f, slot) {
    const t = this.packTiers().find(t => t.id === tid), p = Fair.pack(t, this.packStyles().find(s => s.id === sid)), b = Fair.pick(f[slot * 3], p.bands.map((x, i) => ({ ...x, i })).filter(x => x.w > 0)), rarity = ['common', 'uncommon', 'rare', 'epic', 'legendary'][b.i], set = CREATURES.filter(c => c.rarity === rarity), c = set[Math.floor(f[slot * 3 + 1] * set.length)];
    return { kind: 'card', ref: c.name, name: c.name, rarity, usd: money(b.lo + (b.hi - b.lo) * f[slot * 3 + 2] ** p.k), tier: tid, state: 'Kept' };
  },
  async openPack(id, slot) { const u = need(), i = (u.unopened || []).findIndex(p => p.id === id); if (i < 0) fail('That pack is already open.'); const [p] = u.unopened.splice(i, 1), { floats } = await random(u, 30), c = { id: uid(), ...this.deal(p.tier, p.style || 'normal', floats, slot) }; u.vault.unshift(c); this._record(u, 'pack', p.paid || 0, c.usd, p.tier); save(); return c; },
  async openCase(id) {
    const u = need(), c = this.CASES.find(c => c.id === id); this._charge(u, c.cost, 'Case', c.name); const { floats } = await random(u, 1), it = Fair.pick(floats[0], c.items);
    if (it.prize) this._keep(u, it.prize); else grant(u, it, c.name); this._record(u, 'case', c.cost, it.prize ? PRIZES.find(p => p.id === it.prize).price * .8 : it.usd); save(); return c.items.indexOf(it);
  },
  _keep(u, id) { const p = PRIZES.find(p => p.id === id); u.vault.unshift({ id: uid(), kind: 'prize', ref: id, name: p.name, usd: p.price * .8, state: 'Kept' }); },
  redeem(id) { const u = need(), p = PRIZES.find(p => p.id === id); this._charge(u, p.price, 'Prize', p.name); this._keep(u, id); save(); },
  swapMany(ids) { return { usd: ids.reduce((s, i) => s + this.swap(i).usd, 0) }; },
  payout() { const u = me(), dep = u ? u.tx.filter(t => t.type === 'Deposit').reduce((s, t) => s + t.usd, 0) : 0, done = u ? u.bets.reduce((s, b) => s + b.stake, 0) : 0, need = money(dep * C.withdrawWager); return { dep, need, done, ok: dep > 0 && done >= need }; },
  deposits: async () => [], refs: async () => ({ joined: 0, paid: 0, list: [] }), refOk: async () => true,
  today: () => me() ? me().bets.filter(b => today(b.t) === today()).reduce((s, b) => s + b.stake, 0) : 0,
  swap(id) { const u = need(), i = u.vault.findIndex(v => v.id === id); if (i < 0) return { usd: 0 }; const usd = money(u.vault[i].usd || 0); credit(u, usd); log(u, 'Card sale', usd, u.coin, 'Sold from vault'); u.vault.splice(i, 1); save(); return { usd }; },

  /* ----- bonuses ----- */
  streak() { const u = me(); if (!u) return { n: 0, ready: false }; const s = u.streak, t = today(), y = today(Date.now() - DAY); return s.day === t ? { n: s.n, ready: false } : { n: s.day === y ? s.n % 7 : 0, ready: true }; },
  claimStreak() { const u = need(), s = this.streak(); if (this.today() < C.dailyUnlock) fail(`Bet $${C.dailyUnlock} today to unlock this.`); if (!s.ready) fail('You already opened today’s chest. Come back tomorrow.'); const r = C.streak[s.n]; u.streak = { n: s.n + 1, day: today() }; grant(u, r, 'Daily chest'); save(); return r; },
  wheelReady: () => !!me() && me().wheelDay !== today(),
  async spinWheel() { const u = need(); if (this.today() < C.dailyUnlock) fail(`Bet $${C.dailyUnlock} today to unlock this.`); if (u.wheelDay === today()) fail('You already spun today. The wheel resets at midnight.'); u.wheelDay = today(); const { floats } = await random(u, 1), i = Math.floor(floats[0] * C.wheel.length); grant(u, C.wheel[i], 'Daily wheel'); save(); return i; },
  cashback() { const u = me(); return u ? { usd: money(Math.min(Math.max(0, u.loss) * C.cashback, u.bets.reduce((s, b) => s + b.stake, 0) * C.cashCap)), next: u.cashAt + 7 * DAY } : { usd: 0, next: 0 }; },
  claimCashback() { const u = need(), c = this.cashback(); if (c.next > Date.now()) fail('Cashback pays once a week.'); if (c.usd < 0.01) fail('No losses to pay back right now.'); credit(u, c.usd); log(u, 'Bonus', c.usd, u.coin, 'Weekly cashback'); u.loss = 0; u.cashAt = Date.now(); save(); return c.usd; },
  claimLevel(i) { const u = need(); if (level(u) < i || u.claimed.includes(i)) fail("That level reward isn't ready."); u.claimed.push(i); const r = { usd: C.levels[i].reward }; grant(u, r, C.levels[i].name + ' level'); save(); return r; },
  promo(code) { const u = need(), k = code.trim().toUpperCase(), r = Object.hasOwn(C.promos, k) ? C.promos[k] : null; if (!r) fail("That code isn't valid. Check the spelling."); if (u.promos.includes(k)) fail('You already used that code.'); u.promos.push(k); grant(u, r, 'Code ' + k); save(); return r; },

  /* ----- fairness, limits, demo tools ----- */
  setClient(s) { const u = need(); if (!s.trim()) fail('Enter a client seed.'); u.fair.client = s.trim().slice(0, 40); save(); },
  async rotate() { const u = need(), old = u.fair; sync(u); if (u.open?.mines || u.open?.crash || u.open?.chicken || u.open?.towers || u.open?.blackjack) fail('Finish your open round before revealing the seed.'); u.fair = await newFair(); u.fair.client = old.client; u.fair.last = { server: old.server, hash: old.hash, client: old.client, bets: old.nonce }; save(); },
  setLimit(n) { const u = need(); u.limit = n > 0 ? Math.floor(n) : null; save(); },
  takeBreak(h) { need().breakUntil = Date.now() + h * 36e5; save(); },
  demo(what) { const u = need(); if (what === 'points') credit(u, 1000); if (what === 'timers') { u.wheelDay = null; u.cashAt = 0; u.breakUntil = 0; if (u.streak.day === today()) u.streak.day = today(Date.now() - DAY); } save(); },
};
}
