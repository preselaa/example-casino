// The only file that saves or changes account data. Every page calls Store.*, never localStorage.
// To go live, keep these method names and replace their insides with Supabase calls (see README.md).
{
const KEY = 'casino-demo-v1', DAY = 864e5, C = CONFIG;
let mem = null, subs = [];
const load = () => { try { mem = JSON.parse(localStorage.getItem(KEY)) } catch { } if (!mem || !mem.users) mem = { users: {}, session: null }; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch { } subs.forEach(f => f()); };
load();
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
  if (r.points) u.points += r.points;
  if (r.packs) u.packs += r.packs;
  if (r.usd) { credit(u, r.usd); log(u, 'Bonus', r.usd, u.coin, why); }
};
const level = u => C.levels.reduce((a, l, i) => u.xp >= l.at ? i : a, 0);
const sum = u => Object.entries(u.bal).reduce((s, [k, v]) => s + v * cfg(k).rate, 0);
const rarity = { common: 60, uncommon: 26, rare: 10, epic: 3.4, legendary: 0.6 };
const worth = { common: 120, uncommon: 300, rare: 1200, epic: 4000, legendary: 25000 };
const blank = (email, name) => ({ id: uid(), email, name, created: Date.now(), coin: 'BTC', bal: {}, points: C.startPoints, packs: 1, xp: 0, bonus: null, firstDeposit: false, streak: { n: 0, day: null }, wheelDay: null, loss: 0, cashAt: 0, claimed: [0], promos: [], vault: [], bets: [], tx: [], limit: null, breakUntil: 0 });
const newFair = async () => { const server = Fair.seed(); return { server, hash: await Fair.sha(server), client: Fair.seed(6), nonce: 0, last: null }; };
const random = async (u, n) => { const f = u.fair, nonce = f.nonce++; return { floats: await Fair.floats(f.server, f.client, nonce, n), nonce }; };

window.Store = {
  RARITY: rarity, WORTH: worth, PACK_COST: 1500,
  CASES: [
    { id: 'starter', name: 'Starter case', cost: 2000, a: '#12c98a', b: '#056a63', items: [{ w: 45, points: 800 }, { w: 30, points: 1800 }, { w: 14, usd: 3 }, { w: 9.5, packs: 2 }, { w: 1.5, prize: 'sealed' }] },
    { id: 'tech', name: 'Tech case', cost: 9000, a: '#2f8bff', b: '#1733b8', items: [{ w: 50, points: 4000 }, { w: 30, points: 8000 }, { w: 13.5, prize: 'buds' }, { w: 4.5, prize: 'headset' }, { w: 1.6, prize: 'console' }, { w: 0.4, prize: 'phone' }] },
    { id: 'style', name: 'Style case', cost: 14000, a: '#ff4fa0', b: '#8a1290', items: [{ w: 52, points: 6500 }, { w: 30, points: 12000 }, { w: 14, prize: 'shoe' }, { w: 3.2, prize: 'watch' }, { w: 0.8, prize: 'bag' }] },
  ],
  onChange: f => subs.push(f),
  get user() { return me(); },
  coin: cfg,
  usd: (u = me()) => u ? (u.bal[u.coin] || 0) * cfg(u.coin).rate : 0,
  total: () => me() ? sum(me()) : 0,
  level: () => me() ? level(me()) : 0,

  /* ----- accounts ----- */
  async signUp({ email, name, password, adult }) {
    email = email.trim().toLowerCase(); name = name.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) fail('Enter a full email address, like name@example.com.');
    if (!/^[\w-]{3,16}$/.test(name)) fail('Usernames are 3 to 16 letters, numbers, - or _.');
    if (password.length < 8) fail('Use at least 8 characters for the password.');
    if (!adult) fail(`Confirm that you are ${C.minAge} or older to continue.`);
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
      u.bal = { BTC: 0.0124, ETH: 0.21, SOL: 3.4, XRP: 150, USDT: 420, XMR: 0.6 }; u.points = 60000; u.packs = 3; u.xp = 1840; u.claimed = [0, 1]; u.loss = 86;
      u.bonus = { amount: 100, need: 2000, done: 1240 };
      u.streak = { n: 3, day: today(Date.now() - DAY) };
      [['Deposit', 250, 'USDT', 'Tron'], ['Deposit', 620, 'BTC', 'Bitcoin'], ['Withdrawal', -120, 'SOL', 'Solana']].forEach((x, i) => u.tx.push({ id: uid(), t: Date.now() - (i + 1) * DAY * .7, type: x[0], usd: x[1], coin: x[2], note: x[3], status: 'Complete' }));
      [['crash', 20, 47], ['mines', 10, 0], ['plinko', 5, 20], ['dice', 25, 49.5], ['crash', 15, 0]].forEach((x, i) => u.bets.push({ id: uid(), t: Date.now() - (i + 1) * 36e5, game: x[0], stake: x[1], pay: x[2], coin: 'BTC' }));
      const slab = PRIZES.find(p => p.id === 'slab');
      u.vault.push({ id: uid(), kind: 'prize', ref: 'slab', name: slab.name, worth: slab.pts * .8, state: 'Kept' }, { id: uid(), kind: 'card', ref: 'Emberfox', name: 'Emberfox', rarity: 'uncommon', worth: 300, state: 'Kept' });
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
  async deposit({ coin, net, usd }) {
    const u = need(); usd = money(+usd);
    if (!(usd >= 5)) fail('The smallest deposit is $5.');
    if (usd > 10000) fail('Example deposits stop at $10,000.');
    if (u.limit) { const d = u.tx.filter(t => t.type === 'Deposit' && today(t.t) === today()).reduce((s, t) => s + t.usd, 0); if (d + usd > u.limit) fail(`That goes over your daily deposit limit of $${u.limit}. You have $${Math.max(0, money(u.limit - d))} left today.`); }
    credit(u, usd, coin); u.coin = coin; log(u, 'Deposit', usd, coin, net);
    let bonus = 0;
    if (!u.firstDeposit) { u.firstDeposit = true; bonus = money(Math.min(usd * C.welcome.match, C.welcome.max)); u.bonus = { amount: bonus, need: bonus * C.welcome.playthrough, done: 0 }; }
    save(); return { bonus };
  },
  async withdraw({ coin, net, usd, address }) {
    const u = need(); usd = money(+usd);
    if (!(usd >= 10)) fail('The smallest withdrawal is $10.');
    if (address.trim().length < 6) fail('Enter where to send it. Any text works in the demo.');
    const have = (u.bal[coin] || 0) * cfg(coin).rate;
    if (usd > have + 0.004) fail(`You have $${have.toFixed(2)} in ${coin}.`);
    u.bal[coin] = Math.max(0, u.bal[coin] - usd / cfg(coin).rate); log(u, 'Withdrawal', -usd, coin, net, 'Pending'); save();
  },

  /* ----- betting: placeBet takes the stake, settle pays the result ----- */
  async placeBet(game, stake, n) {
    const u = need(); stake = money(+stake);
    if (u.breakUntil > Date.now()) fail(`You're on a break until ${new Date(u.breakUntil).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.`);
    if (!(stake >= 0.1)) fail('The smallest bet is $0.10.');
    if (stake > this.usd(u) + 0.004) fail(`Not enough ${u.coin}. Deposit or switch coins.`);
    u.bal[u.coin] = Math.max(0, u.bal[u.coin] - stake / cfg(u.coin).rate);
    const r = await random(u, n), bet = { id: uid(), t: Date.now(), game, stake, pay: 0, coin: u.coin, nonce: r.nonce };
    u.bets.unshift(bet); u.bets.length = Math.min(u.bets.length, 100);
    u.xp += stake; u.points += Math.round(stake * C.pointsPerUsd); u.loss += stake;
    let unlocked = 0;
    if (u.bonus) { u.bonus.done += stake; if (u.bonus.done >= u.bonus.need) { unlocked = u.bonus.amount; credit(u, unlocked); log(u, 'Bonus', unlocked, u.coin, 'Welcome match'); u.bonus = null; } }
    save(); return { id: bet.id, floats: r.floats, unlocked };
  },
  settle(id, pay) {
    const u = need(), b = u.bets.find(b => b.id === id); if (!b || b.done) return;
    b.done = true; b.pay = money(pay); credit(u, b.pay, b.coin); u.loss -= b.pay; save();
  },

  /* ----- rewards ----- */
  async openPack() {
    const u = need();
    if (u.packs > 0) u.packs--; else if (u.points >= this.PACK_COST) u.points -= this.PACK_COST; else fail(`A pack costs ${this.PACK_COST.toLocaleString()} points. Play or claim a bonus to earn more.`);
    const { floats: f } = await random(u, 10), tiers = Object.entries(rarity).map(([k, w]) => ({ k, w }));
    const cards = [0, 1, 2, 3, 4].map(i => { const k = Fair.pick(f[i * 2], tiers).k, set = CREATURES.filter(c => c.rarity === k), c = set[Math.floor(f[i * 2 + 1] * set.length)]; return { id: uid(), kind: 'card', ref: c.name, name: c.name, rarity: k, worth: worth[k], state: 'Kept' }; }).sort((a, b) => a.worth - b.worth);
    u.vault.unshift(...cards); save(); return cards;
  },
  async openCase(id) {
    const u = need(), c = this.CASES.find(c => c.id === id);
    if (u.points < c.cost) fail(`This case costs ${c.cost.toLocaleString()} points. You have ${u.points.toLocaleString()}.`);
    u.points -= c.cost; const { floats } = await random(u, 1), it = Fair.pick(floats[0], c.items);
    if (it.prize) this._keep(u, it.prize); else grant(u, it, c.name);
    save(); return c.items.indexOf(it);
  },
  _keep(u, id) { const p = PRIZES.find(p => p.id === id); u.vault.unshift({ id: uid(), kind: 'prize', ref: id, name: p.name, worth: p.pts * .8, state: 'Kept' }); },
  redeem(id) {
    const u = need(), p = PRIZES.find(p => p.id === id);
    if (u.points < p.pts) fail(`You need ${(p.pts - u.points).toLocaleString()} more points for this.`);
    u.points -= p.pts; this._keep(u, id); save();
  },
  swap(id) { const u = need(), i = u.vault.findIndex(v => v.id === id); if (i < 0 || u.vault[i].state !== 'Kept') return 0; const w = Math.round(u.vault[i].worth); u.points += w; u.vault.splice(i, 1); save(); return w; },
  ship(id) { const v = need().vault.find(v => v.id === id); if (v) v.state = 'Shipping requested'; save(); },

  /* ----- bonuses ----- */
  streak() { const u = me(); if (!u) return { n: 0, ready: false }; const s = u.streak, t = today(), y = today(Date.now() - DAY); return s.day === t ? { n: s.n, ready: false } : { n: s.day === y ? s.n % 7 : 0, ready: true }; },
  claimStreak() { const u = need(), s = this.streak(); if (!s.ready) fail('You already opened today’s chest. Come back tomorrow.'); const r = C.streak[s.n]; u.streak = { n: s.n + 1, day: today() }; grant(u, r, 'Daily chest'); save(); return r; },
  wheelReady: () => !!me() && me().wheelDay !== today(),
  async spinWheel() { const u = need(); if (u.wheelDay === today()) fail('You already spun today. The wheel resets at midnight.'); u.wheelDay = today(); const { floats } = await random(u, 1), i = Math.floor(floats[0] * C.wheel.length); grant(u, C.wheel[i], 'Daily wheel'); save(); return i; },
  cashback() { const u = me(); return u ? { usd: money(Math.max(0, u.loss) * C.cashback), next: u.cashAt + 7 * DAY } : { usd: 0, next: 0 }; },
  claimCashback() { const u = need(), c = this.cashback(); if (c.next > Date.now()) fail('Cashback pays once a week.'); if (c.usd < 0.01) fail('No losses to pay back right now.'); credit(u, c.usd); log(u, 'Bonus', c.usd, u.coin, 'Weekly cashback'); u.loss = 0; u.cashAt = Date.now(); save(); return c.usd; },
  claimLevel(i) { const u = need(); if (level(u) < i || u.claimed.includes(i)) fail("That level reward isn't ready."); u.claimed.push(i); const r = { usd: C.levels[i].reward }; grant(u, r, C.levels[i].name + ' level'); save(); return r; },
  promo(code) { const u = need(), k = code.trim().toUpperCase(), r = Object.hasOwn(C.promos, k) ? C.promos[k] : null; if (!r) fail("That code isn't valid. Check the spelling."); if (u.promos.includes(k)) fail('You already used that code.'); u.promos.push(k); grant(u, r, 'Code ' + k); save(); return r; },

  /* ----- fairness, limits, demo tools ----- */
  setClient(s) { const u = need(); if (!s.trim()) fail('Enter a client seed.'); u.fair.client = s.trim().slice(0, 40); u.fair.nonce = 0; save(); },
  async rotate() { const u = need(), old = u.fair; u.fair = await newFair(); u.fair.client = old.client; u.fair.last = { server: old.server, hash: old.hash, client: old.client, bets: old.nonce }; save(); },
  setLimit(n) { const u = need(); u.limit = n > 0 ? Math.floor(n) : null; save(); },
  takeBreak(h) { need().breakUntil = Date.now() + h * 36e5; save(); },
  demo(what) { const u = need(); if (what === 'points') u.points += 50000; if (what === 'timers') { u.wheelDay = null; u.cashAt = 0; u.breakUntil = 0; if (u.streak.day === today()) u.streak.day = today(Date.now() - DAY); } save(); },
};
}
