// The games. Store decides every result; this file draws and animates it.
{
const $ = (s, r = document) => r.querySelector(s), usd = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wait = ms => new Promise(r => setTimeout(r, FX.calm ? Math.min(ms, 60) : ms)), R = Math.random;
const stake = () => Math.max(0, +$('#stake').value || 0), worth = (s, m) => s > 0 ? usd(s * m) : 'free bet';
const cap = s => s[0].toUpperCase() + s.slice(1);
const canvas = (st, c = $('canvas', st)) => { const g = c.getContext('2d'), d = Math.min(2, devicePixelRatio || 1), w = st.clientWidth, h = st.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = w * d; c.height = h * d; } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h]; };

// Free play for visitors with no account: $0 bets only, nothing is saved or paid.
const Guest = {
  o: {}, landed() { }, f: n => [...crypto.getRandomValues(new Uint32Array(n))].map(x => x / 2 ** 32),
  async play(g, s, o = {}) {
    if (Fair.need(g)) { const f = this.f(Fair.need(g)); return { id: 'guest', pay: 0, unlocked: 0, f, mult: Fair.run(g, o, f).mult }; }
    const f = this.f(24), r = { id: 'guest', pay: 0, unlocked: 0 };
    if (g === 'dice') { const roll = Fair.dice(f[0]); return { ...r, roll, mult: roll >= o.over ? Fair.diceMult(o.over) : 0 }; }
    if (g === 'plinko') { const path = Fair.plinko(f, o.rows), slot = path.reduce((a, b) => a + b, 0); return { ...r, path, slot, mult: Fair.board(o.rows, o.risk)[slot] }; }
    if (g === 'blackjack') { const s = this.o.bj = BJ.start(this.f(44)); if (o.pp != null) { const h = s.h[0].c; s.side = { r1: Fair.pairs(h[0], h[1])[0], r2: Fair.plus3(h[0], h[1], s.d[0])[0], pp: 0, t3: 0 }; } return { ...r, ...this.bj() }; }
    if (g === 'towers') { this.o.towers = { bad: Fair.tower(this.f(30), Fair.TOWER[o.level]), c: Fair.TOWER[o.level], n: 0 }; return r; }
    this.o[g] = g === 'mines' ? { mines: Fair.mines(f, o.count), n: 0 } : g === 'chicken' ? { cars: Fair.cars(f, Fair.DANGER[o.level]), n: 0 } : { point: Fair.crash(f[0]), auto: o.auto, t: Date.now() }; return r;
  },
  async stepStart(g, s, o) { const f = this.f(52); if (g === 'hilo') { const x = this.o.hilo = { c: f.map(v => v * 52 | 0), n: 0, w: 0, raw: 1, m: 1 }; return { c: [x.c[0]], mult: 1, won: 0 }; } if (g === 'poker') { const c = this.o.poker = Fair.deck(f, 10); return { c: c.slice(0, 5) }; } const d = Fair.PUMP[o.level]; this.o.pump = { d, n: 0, pop: Math.min(...Fair.mines(f, d)) }; return { n: 0, mult: 1 }; },
  async step(g, a) {
    if (g === 'poker') { const d = this.o.poker; let j = 5; const c = a.hold.map((h, i) => h ? d[i] : d[j++]), h = Fair.hand(c); return { done: true, c, hand: h, mult: h < 0 ? 0 : Fair.HANDS[h][1], pay: 0 }; }
    if (g === 'pump') { const p = this.o.pump, M = () => Fair.minesMult(p.d, p.n); if (a.m === 'cash') return { done: true, n: p.n, pop: p.pop + 1, mult: M(), pay: 0 }; if (p.pop === p.n) return { done: true, burst: true, n: p.n, mult: 0, pay: 0 }; p.n++; return { done: p.n === 25 - p.d, n: p.n, mult: M(), pay: 0 }; }
    const h = this.o.hilo; if (a.m === 'cash') return { done: true, mult: h.m, pay: 0 }; if (h.n >= 51) throw new Error('That was the last card. Cash out.'); const c = h.c[h.n] % 13, e = h.c[++h.n], x = e % 13; if (a.m === 'skip') return { done: false, card: e, mult: h.m, won: h.w }; const hi = a.m === 'hi', ok = hi ? (c === 0 ? x > 0 : x >= c) : (c === 12 ? x < 12 : x <= c); if (!ok) return { done: true, card: e, mult: 0, pay: 0 }; h.raw /= hi ? Fair.hiP(c) : Fair.loP(c); h.m = Math.floor(h.raw * Fair.k() + 1e-7) / 100; h.w++; return { done: false, card: e, mult: h.m, won: h.w };
  },
  async minesOpen(c) { const m = this.o.mines, k = m.mines.length; if (m.mines.includes(c)) return { done: true, mine: true, mines: m.mines, mult: 0, pay: 0 }; m.n++; const mult = Fair.minesMult(k, m.n); return m.n === 25 - k ? { done: true, mines: m.mines, mult, pay: 0 } : { done: false, mult, next: Fair.minesMult(k, m.n + 1) }; },
  async drops(s, o, n) { const l = []; for (let i = 0; i < n; i++) l.push(await this.play('plinko', s, o)); return l; },
  async minesCash() { const m = this.o.mines; return { done: true, mines: m.mines, mult: Fair.minesMult(m.mines.length, m.n), pay: 0 }; },
  async chickenGo() { const c = this.o.chicken, d = c.cars.length, lane = c.n; if (c.cars.includes(lane)) return { done: true, hit: true, lane, mult: 0, pay: 0 }; c.n++; return { done: c.n === 20 - d, hit: false, lane, mult: Fair.chickenMult(d, c.n), pay: 0 }; },
  bj() { const s = this.o.bj; return { ...BJ.view(s), side: s.side, pay: 0, mult: s.ph === 'done' ? s.w / BJ.staked(s) : 0 }; }, async bjAct(m) { BJ.cost(this.o.bj, m); BJ.act(this.o.bj, m); return this.bj(); },
  async towersPick(col) { const t = this.o.towers; if (t.bad.includes(t.n * 4 + col)) return { done: true, hit: true, bad: t.bad, mult: 0, pay: 0 }; t.n++; return { done: t.n === 9, hit: false, bad: t.bad, mult: Fair.towerMult(t.c, t.n), pay: 0 }; }, async towersCash() { const t = this.o.towers; return { done: true, bad: t.bad, mult: Fair.towerMult(t.c, t.n), pay: 0 }; },
  async chickenCash() { const c = this.o.chicken; return { done: true, mult: Fair.chickenMult(c.cars.length, c.n), pay: 0 }; },
  at() { return Math.exp((Date.now() - this.o.crash.t) / 1000 * .16); },
  async crashPoll() { const c = this.o.crash, m = this.at(); return c.auto && c.auto <= c.point && m >= c.auto ? { done: true, point: c.point, out: c.auto, pay: 0 } : m >= c.point ? { done: true, point: c.point, out: null, pay: 0 } : { done: false, elapsed: (Date.now() - c.t) / 1000 }; },
  async crashCash() { const r = await this.crashPoll(); return r.done ? r : { done: true, point: this.o.crash.point, out: Math.min(this.o.crash.point, Math.floor(this.at() * 100) / 100), pay: 0 }; },
};
const eng = () => Store.user ? Store : Guest;
const bet = async (id, o, st = stake()) => { if (!Store.user && st > 0) { App.auth('signup'); return null; } try { const b = await eng().play(id, st, o); if (b.unlocked > 0) { App.toast(`Bonus unlocked: ${usd(+b.unlocked)}`); FX.burst(100); } return b; } catch (e) { App.toast(e.message); return null; } };

/* ---------- the win moment ---------- */
const cheer = (m, paid, quiet) => {
  const st = $('.stage'); if (!st) return; st.classList.remove('won', 'lost'); st.offsetWidth;
  if (m <= 1) { if (!quiet) $('.pop', st)?.remove(); st.classList.add('lost'); if (!quiet) FX.lose(); return; }
  const big = m >= 10, huge = m >= 50; st.classList.add('won'); if (quiet && m < 3) { FX.gem(Math.min(12, m * 3)); return; }
  if (!(paid > 0)) { $('.pop', st)?.remove(); const p = document.createElement('div'); p.className = 'pop free'; p.innerHTML = `<b>${m.toFixed(2)}×</b><span>Free bet, nothing won</span>`; st.append(p); setTimeout(() => p.remove(), 1700); FX.gem(4); return; } // no coins, no balance bump
  $('.pop', st)?.remove(); const p = document.createElement('div'); p.className = 'pop' + (big ? ' big' : ''); p.innerHTML = `${big ? `<em>${huge ? 'Huge win' : 'Big win'}</em>` : ''}<b>${m.toFixed(2)}×</b><span></span>`; st.append(p); setTimeout(() => p.remove(), big ? 3000 : 1700);
  const s = $('span', p); { const t0 = performance.now(), go = t => { const k = FX.calm ? 1 : Math.min(1, (t - t0) / (big ? 1300 : 500)); s.textContent = usd(paid * (1 - (1 - k) ** 3)); if (k < 1 && p.isConnected) requestAnimationFrame(go); }; requestAnimationFrame(go); const b = $('.bal'); b?.classList.remove('up'); b?.offsetWidth; b?.classList.add('up'); }
  FX.win(m >= 5); FX.spark(p, '#19f5a0', 34, 9); { const q = st.getBoundingClientRect(), n = Math.min(75, 14 + m * 3); FX.burst(n, { x: q.left + q.width * .12, y: q.bottom - 30, w: 40 }); FX.burst(n, { x: q.right - q.width * .12, y: q.bottom - 30, w: 40 }); } if (big) { FX.fireworks(huge ? 12 : 6, '#ffd34d'); FX.shake(st, huge); }
};
const finish = (r, quiet) => { eng().landed(r); cheer(+r.mult, +r.pay, quiet); };
const hist = []; const addHist = (m, ok) => { hist.unshift([m, ok]); hist.length = Math.min(6, hist.length); const h = $('.hist'); if (h) h.innerHTML = hist.map(x => `<span class="${x[1] ? 'g' : ''}">${x[0]}</span>`).join(''); };

const GEM = '<svg viewBox="-22 -22 44 44"><path d="M-20-8-10-20h20L20-8 0 20z" fill="#7dffd4"/><path d="M-20-8H20L0 20z" fill="#12d98a"/><path d="M-9-8H9L0 20zM-10-20 0-8-20-8z" fill="#d8fff1"/></svg>';
const MINE = '<svg viewBox="-26 -26 52 52"><path d="M0-25v50M-25 0h50M-18-18l36 36M18-18l-36 36" stroke="#ff4d6d" stroke-width="6" stroke-linecap="round"/><circle r="17" fill="#ff4d6d"/><circle r="8" fill="#5c0a25"/><circle cx="-6" cy="-7" r="4" fill="#fff"/></svg>';
const seg = (id, items, on) => `<div class="seg" id="${id}" role="radiogroup">${items.map(([v, t]) => `<button type="button" role="radio" aria-checked="${v === on}" data-s="${v}" class="${v === on ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const segOn = (id, f) => $('#' + id).addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b || b.disabled) return; [...b.parentElement.children].forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); FX.tap(); f(b.dataset.s); });
const lock = (sel, v) => document.querySelectorAll(sel).forEach(e => e.disabled = v);
const COLS = [['#ff4f9a', '#a3104f'], ['#45ccff', '#0f5fae'], ['#2cf5aa', '#067a55'], ['#ffd34d', '#b36a08'], ['#b98bff', '#5522c8']].map(([c, d]) => { const s = document.createElement('canvas'); s.width = s.height = 48; const g = s.getContext('2d'), q = g.createRadialGradient(16, 14, 2, 24, 24, 25); q.addColorStop(0, '#fff'); q.addColorStop(.3, c); q.addColorStop(1, d); g.fillStyle = q; g.beginPath(); g.arc(24, 24, 23, 0, 7); g.fill(); return { c, d, s }; });
const RISK = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['expert', 'Expert']], keep = { rows: 16, risk: 'medium', level: 'easy', count: 3, tower: 'easy' };

const LW = () => innerWidth < 700 ? 86 : 116;
const games = {
  /* ===== cross the road ===== */
  chicken: {
    ctl: () => `<div class="f">Difficulty${seg('lv', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']], keep.level)}</div><p class="soft small" id="lvi"></p>`,
    more: '<button id="hop" class="btn vi wide" type="button" disabled>Go</button><div class="net"><span id="netl">Total profit (1.00×)</span><b class="num" id="net">$0.00</b></div>',
    stage: '<div class="road"><div class="world" id="world"></div></div>', main: 'Play',
    go(st, btn, alive) {
      const w = $('#world'), hop = $('#hop'); let r = null, busy = false, lanes = 19, timer;
      const d = () => Fair.DANGER[keep.level], X = i => `calc(var(--walk) + ${i} * var(--lw) + var(--lw) / 2)`;
      const info = () => $('#lvi').textContent = `${d()} of 20 lanes ${d() > 1 ? 'have' : 'has'} a car coming. Top payout ${Fair.chickenMult(d(), 20 - d()).toLocaleString('en-US')}×.`;
      const build = () => {
        lanes = 20 - d(); w.style.setProperty('--lw', LW() + 'px');
        w.innerHTML = `<div class="walk"><div class="lightpole"><i></i><i></i></div><div class="bush"></div><div class="zebra"></div></div>${Array.from({ length: lanes }, (_, i) => `<button type="button" class="ln" data-l="${i}" aria-label="Lane ${i + 1}, pays ${Fair.chickenMult(d(), i + 1)} times"><span class="hole"></span><span class="gate"></span><b>${Fair.chickenMult(d(), i + 1).toLocaleString('en-US', { minimumFractionDigits: 2 })}×</b></button>`).join('')}<div class="walk end"><div class="flag">Finish</div></div><div class="hen" id="hen"><span>${art('games/hen', HEN)}</span></div>`;
        put(-1); net(0);
      };
      const put = i => { const h = $('#hen'); h.style.left = i < 0 ? 'calc(var(--walk) / 2)' : X(i); const view = st.clientWidth, walk = w.firstElementChild.offsetWidth, x = i < 0 ? 0 : walk + i * LW() + LW() / 2; w.style.transform = `translateX(${-Math.max(0, Math.min(x - view * .36, w.scrollWidth - view))}px)`; [...w.querySelectorAll('.ln')].forEach((l, k) => { l.classList.toggle('done', k < i); if (k <= i && r && i === r.n - 1) l.classList.add('safe'); l.classList.toggle('here', k === i); l.classList.toggle('next', !!r && k === i + 1); }); };
      const net = m => { const s = r?.s || 0; $('#netl').textContent = `Total profit (${(m || 1).toFixed(2)}×)`; $('#net').textContent = usd(m ? s * m - s : 0); };
      const drive = (i, hit) => { const l = w.querySelector(`[data-l="${i}"]`); if (!l) return; const c = document.createElement('i'); c.className = 'car' + (hit ? ' hit' : ''); c.innerHTML = CARS[keep.level === 'expert' && R() < .6 ? 3 : R() * 3 | 0]; const H = st.clientHeight, dur = hit ? 1250 : 1100 + R() * 1000; l.append(c); c.animate([{ transform: 'translate(-50%,-150px)' }, { transform: `translate(-50%,${st.clientHeight + 160}px)` }], { duration: dur, easing: 'linear' }).onfinish = () => c.remove(); return ((H / 2 - 6 - c.offsetHeight + 150) / (H + 310)) * dur; }; // when the bumper reaches the chicken
      const traffic = () => { clearTimeout(timer); if (!alive()) return; if (!FX.calm && !document.hidden) { const at = r ? r.n : -1, i = at + 1 + (R() * 7 | 0); if (i < lanes && !(busy && i === at + 1)) drive(i); } timer = setTimeout(traffic, 260 + R() * 420); };
      const jump = async i => { const h = $('#hen'); h.classList.remove('hop'); h.offsetWidth; h.classList.add('hop'); FX.hop(); put(i); await wait(330); };
      const start = (s, n = 0, m = 0) => { r = { s, n }; $('#hen').className = 'hen'; lock('#lv button,#stake,.amt button', true); hop.disabled = false; put(n - 1); net(m); btn.disabled = !n; btn.textContent = n ? `Cash out ${worth(s, m)}` : 'Cross a lane first'; };
      const stop = () => { r = null; lock('#lv button,#stake,.amt button', false); hop.disabled = true; btn.disabled = false; btn.textContent = 'Play'; w.querySelectorAll('.next').forEach(x => x.classList.remove('next')); };
      const step = async () => {
        if (!r || busy) return; busy = true; hop.disabled = btn.disabled = true; const i = r.n;
        try {
          const x = await eng().chickenGo(); if (!alive()) return;
          if (x.hit) { await jump(i); if (!alive()) return; const h = $('#hen'); await wait(260); if (!alive()) return; h.classList.add('scared'); FX.horn(); const t = drive(i, true); w.querySelector(`[data-l="${i}"]`).classList.add('danger'); await wait(t); if (!alive()) return; h.classList.remove('scared'); h.classList.add('flat'); const dl = w.querySelector(`[data-l="${i}"]`); dl.classList.remove('here', 'danger'); dl.classList.add('dead'); FX.crash(); FX.shake(st, true); FX.burst(34, h, 'feather'); FX.spark(h, '#ff4d6d', 30, 9); cheer(0); addHist(`${i} lanes`, false); net(0); stop(); return; }
          await jump(i); await wait(170); if (!alive()) return; r.n++; const l = w.querySelector(`[data-l="${i}"]`); l.classList.add('safe'); FX.gem(i + 1); FX.spark($('.hole', l), '#ffd34d', 18, 6); net(+x.mult);
          if (x.done) { const s = r.s; stop(); addHist((+x.mult).toFixed(2) + '×', true); cheer(+x.mult, s > 0 ? +x.pay : 0); }
          else { btn.textContent = `Cash out ${worth(r.s, +x.mult)}`; btn.disabled = hop.disabled = false; }
        } catch (e) { App.toast(e.message); if (r) hop.disabled = false; } finally { busy = false; }
      };
      const o = Store.user?.open?.chicken; if (o) { keep.level = Object.keys(Fair.DANGER).find(k => Fair.DANGER[k] === o.count) || keep.level; [...$('#lv').children].forEach(b => b.classList.toggle('on', b.dataset.s === keep.level)); }
      build(); info(); traffic(); if (o) start(+o.stake, o.opened.length, +o.mult);
      segOn('lv', v => { keep.level = v; build(); info(); }); hop.onclick = step;
      w.addEventListener('click', e => { const l = e.target.closest('.ln'); if (l && r && +l.dataset.l === r.n) step(); });
      return async () => {
        if (busy) return false; busy = true; btn.disabled = hop.disabled = true;
        try { if (r) { const x = await eng().chickenCash(), s = r.s; if (!alive()) return; stop(); addHist((+x.mult).toFixed(2) + '×', true); cheer(+x.mult, s > 0 ? +x.pay : 0); } else { const s = stake(), b = await bet('chicken', { level: keep.level }); if (b && alive()) { build(); start(s); } else btn.disabled = false; } }
        catch (e) { App.toast(e.message); btn.disabled = false; if (r) hop.disabled = false; } finally { busy = false; }
      };
    },
  },
  /* ===== towers ===== */
  towers: {
    ctl: () => `<div class="f">Difficulty${seg('tl', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert'], ['master', 'Master']], keep.tower)}</div><p class="soft small" id="tli"></p>`,
    more: '<button id="tr" class="btn wide" type="button" disabled>Pick a random tile</button><div class="net"><span id="netl">Total profit (1.00×)</span><b class="num" id="net">$0.00</b></div>',
    stage: '<div class="moon"></div><div class="hist"></div><div class="tower" id="tw"></div>', main: 'Play',
    go(st, btn, alive) {
      const w = $('#tw'), rnd = $('#tr'), C = () => Fair.TOWER[keep.tower], HOT = '<svg viewBox="0 0 40 40"><path d="M20 3c3 8 12 11 12 21a12 12 0 0 1-24 0c0-5 3-8 5-11 1 3 2 4 4 4 1-5 0-9 3-14z" fill="#ff6a2b"/><path d="M20 18c2 4 6 6 6 11a6 6 0 0 1-12 0c0-5 5-6 6-11z" fill="#ffe08a"/></svg>', CROWN = '<svg viewBox="0 0 40 40"><path d="M5 30 3 12l9 7 8-13 8 13 9-7-2 18z" fill="#ffd34d"/><path d="M20 6l8 13 9-7-2 18H20z" fill="#e59a14"/><path d="M5 32h30v4H5z" fill="#fff0b0"/><circle cx="20" cy="24" r="3" fill="#ff3d8b"/></svg>'; let r = null, busy = false;
      const net = m => { const s = r?.s || 0; $('#netl').textContent = `Total profit (${(m || 1).toFixed(2)}×)`; $('#net').textContent = usd(m ? s * m - s : 0); };
      const info = () => { const [t, z] = C(); $('#tli').textContent = `${t - z} safe tile${t - z > 1 ? 's' : ''} out of ${t} on every floor. Reach the top for ${Fair.towerMult(C(), 9).toLocaleString('en-US')}×.`; };
      const build = () => { const [t] = C(); w.innerHTML = `<div class="crest">${CROWN}</div>` + Array.from({ length: 9 }, (_, k) => { const f = 8 - k; return `<div class="fl" data-f="${f}"><b class="num">${Fair.towerMult(C(), f + 1).toLocaleString('en-US', { minimumFractionDigits: 2 })}×</b>${Array.from({ length: t }, (_, c) => `<button type="button" class="tt" data-c="${c}" disabled aria-label="Floor ${f + 1}, tile ${c + 1}"><span><i></i><i></i></span></button>`).join('')}</div>`; }).join(''); net(0); };
      const floor = f => w.querySelector(`[data-f="${f}"]`), set = (f, c, bad, dim) => { const e = floor(f).querySelector(`[data-c="${c}"]`); e.querySelector('i:last-child').innerHTML = bad ? HOT : CROWN; e.classList.add('open', bad ? 'hot' : 'ok'); if (dim) e.classList.add('dim'); e.disabled = true; return e; };
      const mark = () => w.querySelectorAll('.fl').forEach(e => { const on = !!r && +e.dataset.f === r.n; e.classList.toggle('now', on); e.classList.toggle('past', !!r && +e.dataset.f < r.n); e.querySelectorAll('.tt').forEach(b => { if (!b.classList.contains('open')) b.disabled = !on; }); });
      const start = s => { r = { s, n: 0, m: 1 }; lock('#tl button,#stake,.amt button', true); rnd.disabled = false; btn.disabled = true; btn.textContent = 'Pick a tile'; mark(); };
      const stop = bad => { const [t] = C(), n = r.n; r = null; for (let f = 0; f < 9; f++) for (let c = 0; c < t; c++) if (!floor(f).querySelector(`[data-c="${c}"]`).classList.contains('open')) set(f, c, bad.includes(f * 4 + c), true); mark(); lock('#tl button,#stake,.amt button', false); rnd.disabled = true; btn.disabled = false; btn.textContent = 'Play'; };
      const pick = async c => {
        if (!r || busy) return; busy = true; const f = r.n, el = floor(f).querySelector(`[data-c="${c}"]`); el.classList.add('wait'); FX.tap();
        try { const [x] = await Promise.all([eng().towersPick(c), wait(130)]); if (!alive()) return; el.classList.remove('wait'); set(f, c, x.hit);
          if (x.hit) { floor(f).classList.add('burn'); FX.crash(); FX.shake(st, true); FX.spark(el, '#ff7a2b', 80, 13); const n = r.n; await wait(420); if (!alive()) return; stop(x.bad); net(0); addHist(`Floor ${n + 1}`, false); cheer(0); return; }
          r.n++; r.m = +x.mult; FX.gem(f * 2 + 1); FX.spark(el, '#ffd34d', 22 + f * 4, 6 + f * .6); net(r.m); if (f > 4) FX.shake(st);
          if (x.done) { const s = r.s; await wait(300); if (!alive()) return; stop(x.bad); addHist(lab2(+x.mult), true); cheer(+x.mult, s > 0 ? +x.pay : 0); if (s > 0) FX.fireworks(12, '#ffd34d'); } else { btn.disabled = false; btn.textContent = `Cash out ${worth(r.s, r.m)}`; mark(); }
        } catch (e) { el.classList.remove('wait'); App.toast(e.message); } finally { busy = false; }
      };
      const lab2 = m => m.toFixed(2) + '×', o = Store.user?.open?.towers; if (o) { keep.tower = Object.keys(Fair.TOWER).find(k => Fair.TOWER[k][0] * 10 + Fair.TOWER[k][1] === +o.cfg) || keep.tower; [...$('#tl').children].forEach(b => b.classList.toggle('on', b.dataset.s === keep.tower)); }
      build(); info(); if (o) { start(+o.stake); o.opened.forEach(e => set(e >> 2, e & 3, false)); r.n = o.opened.length; r.m = +o.mult; mark(); if (r.n) { btn.disabled = false; btn.textContent = `Cash out ${worth(r.s, r.m)}`; net(r.m); } }
      segOn('tl', v => { keep.tower = v; build(); info(); }); w.addEventListener('click', e => { const b = e.target.closest('.tt'); if (b && !b.disabled) pick(+b.dataset.c); }); rnd.onclick = () => pick(R() * C()[0] | 0);
      return async () => { if (busy) return; busy = true; btn.disabled = true; try { if (r) { const x = await eng().towersCash(), s = r.s; if (!alive()) return; stop(x.bad); addHist(lab2(+x.mult), true); cheer(+x.mult, s > 0 ? +x.pay : 0); } else { const s = stake(), b = await bet('towers', { level: keep.tower }); if (b && alive()) { build(); start(s); } else btn.disabled = false; } } catch (e) { App.toast(e.message); btn.disabled = false; } finally { busy = false; } };
    },
  },
  /* ===== blackjack ===== */
  blackjack: {
    ctl: () => `<div class="f">Speed${seg('bjs', [['1.5', 'Slow'], ['1', 'Normal'], ['.5', 'Fast'], ['.08', 'Instant']], keep.speed || '1')}</div><label class="chk" for="sb" ${Store.basic ? 'hidden' : ''}><input type="checkbox" id="sb" ${keep.side ? 'checked' : ''}>Side bets</label><div class="two2" id="sbw" ${keep.side ? '' : 'hidden'}><label class="f" for="s-pp">Perfect Pairs<input id="s-pp" type="number" inputmode="decimal" min="0" step="any" value="${keep.pp ?? 1}"><span class="soft small">Up to 22×</span></label><label class="f" for="s-t3">21+3<input id="s-t3" type="number" inputmode="decimal" min="0" step="any" value="${keep.t3 ?? 1}"><span class="soft small">Up to 101×</span></label></div>`, main: 'Deal',
    more: '<div class="acts"><button class="btn" id="b-hit" data-mv="hit" disabled>Hit</button><button class="btn" id="b-stand" data-mv="stand" disabled>Stand</button><button class="btn" id="b-split" data-mv="split" disabled>Split</button><button class="btn" id="b-double" data-mv="double" disabled>Double</button></div>',
    stage: '<div class="felt"><div class="shoe"></div><div class="side0"><div class="hand" id="dl"></div></div><div class="rule"><svg viewBox="0 0 600 96"><defs><path id="arc1" d="M20 14Q300 104 580 14"/></defs><text><textPath href="#arc1" startOffset="50%" text-anchor="middle">Blackjack pays 3 to 2 &#160;&#160;♦&#160;&#160; Dealer stands on 17</textPath></text></svg></div><div class="sidep" id="sidep"></div><div class="side1" id="pl"></div><div class="insq" id="insq" hidden><h3>Insurance?</h3><p>Costs half your bet. Pays 2 to 1 if the dealer has blackjack.</p><div class="row"><button class="btn au" data-mv="insure">Take it</button><button class="btn" data-mv="skip">No thanks</button></div></div></div><div class="hist"></div>',
    go(st, btn, alive) {
      const RK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SU = ['♠', '♥', '♣', '♦']; let v = null, busy = false, base = 0; const zz = wait, sp = () => +(keep.speed || 1); { segOn('bjs', x => keep.speed = x); $('#sb').onchange = e => { keep.side = e.target.checked; $('#sbw').hidden = !keep.side; }; $('#s-pp').oninput = e => keep.pp = e.target.value; $('#s-t3').oninput = e => keep.t3 = e.target.value; }
      const el = (c, hide) => { const d = document.createElement('div'); d.className = 'pc' + (hide ? ' dn' : ''); d.innerHTML = `<span><i class="pf ${c != null && (c / 13 | 0) % 2 ? 'red' : ''}">${c == null ? '' : `<b>${RK[c % 13]}</b><u>${SU[c / 13 | 0]}</u><em>${SU[c / 13 | 0]}</em>`}</i><i class="pb"></i></span>`; return d; };
      const tot = (h, cards, note) => { let t = h.querySelector('.tt0'); if (!t) { t = document.createElement('div'); t.className = 'tt0 num'; h.append(t); } if (!cards.length) { t.hidden = true; return; } t.hidden = false; const n = BJ.total(cards); t.textContent = note || (BJ.soft(cards) && n < 21 ? `${n - 10}, ${n}` : n); };
      const deal = async (h, c, hide) => { const d = el(c, hide); h.querySelector('.cs').append(d); FX.tap(); await zz(sp() * 260); return d; };
      const mk = i => { const h = document.createElement('div'); h.className = 'hand'; h.dataset.h = i; h.innerHTML = '<div class="cs"></div><div class="stk num"></div>'; $('#pl').append(h); return h; }, H = i => $(`#pl [data-h="${i}"]`), stk = (h, x) => h.querySelector('.stk').textContent = base > 0 ? usd(base * x) : 'Free';
      const ctl = () => { const on = !!v && !v.done && v.ph === 'play' && !busy, h = v?.h[v.a]; $('#b-hit').disabled = $('#b-stand').disabled = !on; $('#b-double').disabled = !(on && h.c.length === 2); $('#b-split').disabled = !(on && BJ.pair(v)); btn.disabled = busy || (!!v && !v.done); $('#insq').hidden = !(v && v.ph === 'ins' && !busy); lock('#stake,.amt button,#s-pp,#s-t3,#sb', !!v && !v.done); document.querySelectorAll('#pl .hand').forEach(x => x.classList.toggle('act', on && +x.dataset.h === v.a)); };
      // Draw whatever changed between the last view and the new one, one card at a time.
      const show = async n => {
        const o = v; if (o && o.h.length < n.h.length) { const c2 = H(0).querySelector('.cs').lastElementChild, h2 = mk(1); H(0).classList.add('sp'); h2.querySelector('.cs').append(c2); FX.hop(); tot(H(0), [n.h[0].c[0]]); tot(h2, [n.h[1].c[0]]); stk(h2, 1); await zz(sp() * 380); }
        for (let i = 0; i < n.h.length; i++) { const h = H(i); for (let k = h.querySelectorAll('.pc').length; k < n.h[i].c.length; k++) { await deal(h, n.h[i].c[k]); if (!alive()) return; tot(h, n.h[i].c.slice(0, k + 1)); } stk(h, n.h[i].x); if (BJ.total(n.h[i].c) > 21) { h.classList.add('bust'); tot(h, n.h[i].c, 'Bust ' + BJ.total(n.h[i].c)); FX.lose(); } }
        if (n.done) { await zz(sp() * 300); const D = $('#dl'), q = D.querySelector('.dn'); if (q) { q.querySelector('.pf').outerHTML = el(n.d[1]).querySelector('.pf').outerHTML; q.offsetWidth; q.classList.remove('dn'); FX.hop(); await zz(sp() * 520); } if (!alive()) return; tot(D, n.d.slice(0, 2)); for (let k = 2; k < n.d.length; k++) { await zz(sp() * 260); await deal(D, n.d[k]); if (!alive()) return; tot(D, n.d.slice(0, k + 1)); } }
        v = n;
      };
      const over = r => {
        const dt = BJ.total(r.d), nat = r.h.length === 1 && r.h[0].c.length === 2 && BJ.total(r.h[0].c) === 21, dn = dt === 21 && r.d.length === 2; if (nat) tot(H(0), r.h[0].c, 'Blackjack'); if (dn) tot($('#dl'), r.d, 'Blackjack'); else if (dt > 21) tot($('#dl'), r.d, 'Bust ' + dt);
        let win = 0; r.h.forEach((h, i) => { const t = BJ.total(h.c), k = t > 21 ? 'lose' : nat && !dn ? 'win' : dn ? (nat ? 'push' : 'lose') : dt > 21 || t > dt ? 'win' : t === dt ? 'push' : 'lose'; H(i).classList.add(k); if (k === 'win') { win = 1; FX.spark(H(i), '#19f5a0', 26, 8); } });
        const m = +r.mult; addHist(m > 1 ? (nat ? 'Blackjack' : 'Win') : m === 1 ? 'Push' : 'Lose', m > 1); eng().landed(r); if (m === 1) { FX.gem(3); App.toast('Push. Your bet comes back.'); } else cheer(m, base > 0 ? +r.pay : 0); if (nat && m > 1 && base > 0) FX.fireworks(6, '#ffd34d');
      };
      const sides = d => { const e = $('#sidep'); if (!d) { e.innerHTML = ''; return; } const show = (n, a, m) => `<span class="${m > 0 ? 'ok' : ''}">${n}<b class="num">${m > 0 ? `${m}× ${a > 0 ? usd(a * m) : ''}` : a > 0 ? 'Lost ' + usd(a) : 'No win'}</b></span>`; e.innerHTML = show('Perfect Pairs', +d.pp, +d.r1) + show('21+3', +d.t3, +d.r2); if (d.r1 > 0 || d.r2 > 0) { FX.win(d.r1 > 12 || d.r2 > 12); FX.spark(e, '#ffd34d', 50, 10); } };
      const table = () => { $('#sidep').innerHTML = ''; $('#dl').className = 'hand'; $('#dl').innerHTML = '<div class="cs"></div>'; $('#pl').innerHTML = ''; mk(0); };
      const open = async n => { table(); stk(H(0), 1); const D = $('#dl'); await deal(H(0), n.h[0].c[0]); tot(H(0), [n.h[0].c[0]]); await deal(D, n.d[0]); if (!alive()) return; tot(D, [n.d[0]]); v = { ...n, h: [{ ...n.h[0], c: n.h[0].c.slice(0, 2) }], done: false }; await deal(H(0), n.h[0].c[1]); tot(H(0), n.h[0].c.slice(0, 2)); await deal(D, null, true); sides(n.side); };
      const move = async m => { if (busy || !v || v.done) return; busy = true; ctl(); try { const r = await eng().bjAct(m); if (!alive()) { eng().landed(r); return; } await show(r); if (!alive()) return eng().landed(r); if (r.done) over(r); } catch (e) { App.toast(e.message); } finally { busy = false; if (alive()) ctl(); } };
      const o = Store.user?.open?.blackjack; table(); if (o?.view) { const s = o.view; base = +o.stake - (+s.side?.pp || 0) - (+s.side?.t3 || 0); base = base / s.h.reduce((a, h) => a + +h.x, 0); if (s.ins) base = (+o.stake - (+s.side?.pp || 0) - (+s.side?.t3 || 0)) / 1.5; sides(s.side); const D = $('#dl'); D.querySelector('.cs').append(el(s.d[0]), el(null, true)); tot(D, [s.d[0]]); s.h.forEach((h, i) => { const e = H(i) || mk(i); h.c.forEach(c => e.querySelector('.cs').append(el(c))); tot(e, h.c); stk(e, h.x); }); if (s.h.length > 1) H(0).classList.add('sp'); v = { ...s, done: false }; }
      document.querySelectorAll('.play [data-mv]').forEach(b => b.onclick = () => move(b.dataset.mv)); ctl();
      return async () => { if (busy || (v && !v.done)) return; busy = true; ctl(); btn.disabled = true; const s = stake(), N = id => keep.side && !Store.basic ? Math.max(0, Math.floor((+$(id).value || 0) * 100) / 100) : 0, pp = s > 0 ? N('#s-pp') : 0, t3 = s > 0 ? N('#s-t3') : 0, r = await bet('blackjack', keep.side && !Store.basic ? { pp, t3 } : {}, Math.round((s + pp + t3) * 100) / 100); if (r && !alive()) { eng().landed(r); return; } if (r) { base = s; await open(r); if (!alive()) { eng().landed(r); return; } if (r.done) { await show(r); if (!alive()) { eng().landed(r); return; } over(r); } else v = r; } busy = false; if (alive()) ctl(); };
    },
  },
  /* ===== crash ===== */
  crash: {
    ctl: () => `<label class="f" for="auto">Cash out automatically at<input id="auto" type="number" inputmode="decimal" min="1.01" step="0.1" value="2"></label>`,
    stage: `<canvas></canvas><div class="hist"></div><div class="big" id="mult">1.00×<small class="soft">Place a bet to launch</small></div>`, main: 'Place bet',
    go(st, btn, alive) {
      let live = null; const stars = Array.from({ length: 70 }, () => [R(), R(), .3 + R() * 1.6]), puff = []; let drift = 0;
      const paint = (m, state) => {
        const [g, w, h] = canvas(st), top = Math.max(2, m * 1.25), px = 26, py = h - 30, n = 60, T = Math.log(m) / .16 || .01, span = Math.max(4, T * 1.15), hot = m >= 10 ? '#ffd34d' : m >= 3 ? '#ff3d8b' : '#8d5bff', col = state === 'bust' ? '#ff4d6d' : hot;
        if (state === 'fly') drift += .0012 + m * .0006; for (const s of stars) { g.globalAlpha = .25 + s[2] * .3; g.fillStyle = '#fff'; const x = ((s[0] - drift * s[2]) % 1 + 1) % 1 * w, y = (s[1] + drift * s[2] * .5) % 1 * h, l = state === 'fly' ? Math.min(16, m * s[2] * 2) : 1; g.fillRect(x, y, l + s[2], s[2]); } g.globalAlpha = 1;
        g.strokeStyle = '#ffffff14'; g.fillStyle = '#a9a3d6'; g.font = '600 13px Onest,sans-serif'; g.lineWidth = 1;
        for (let i = 0; i < 5; i++) { const y = py - i * (h - 90) / 4; g.beginPath(); g.moveTo(px + 26, y); g.lineTo(w, y); g.stroke(); g.fillText((1 + (top - 1) * i / 4).toFixed(1) + '×', 10, y + 4); }
        const X = t => px + 26 + t / span * (w - px - 80), Y = v => py - (v - 1) / (top - 1) * (h - 90);
        const line = () => { g.beginPath(); g.moveTo(X(0), Y(1)); for (let i = 1; i <= n; i++) { const t = T * i / n; g.lineTo(X(t), Y(Math.exp(t * .16))); } };
        line(); g.lineTo(X(T), py); g.lineTo(X(0), py); const gr = g.createLinearGradient(0, Y(m), 0, py); gr.addColorStop(0, col + '77'); gr.addColorStop(1, col + '05'); g.fillStyle = gr; g.fill();
        line(); const lg = g.createLinearGradient(X(0), 0, X(T), 0); lg.addColorStop(0, '#35c8ff'); lg.addColorStop(1, col); g.lineWidth = 7; g.lineCap = 'round'; g.strokeStyle = lg; g.shadowColor = col; g.shadowBlur = 24; g.stroke(); g.shadowBlur = 0;
        if (state === 'fly') for (let i = 0; i < 2; i++) puff.push([X(T) - 12, Y(m) + 14, -1 - R() * 3, 1 + R() * 2, 1]); g.globalCompositeOperation = 'lighter'; for (let i = puff.length; i--;) { const p = puff[i]; p[0] += p[2]; p[1] += p[3]; p[4] -= .035; if (p[4] <= 0) { puff.splice(i, 1); continue; } g.globalAlpha = p[4] * .7; g.fillStyle = p[4] > .6 ? '#ffd34d' : '#ff5a3c'; g.beginPath(); g.arc(p[0], p[1], 3 + p[4] * 6, 0, 7); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        this.at = { x: X(T), y: Y(m) }; if (state === 'bust') return;
        g.save(); g.translate(X(T), Y(m) + (state === 'fly' ? Math.sin(performance.now() / 60) * 1.2 : 0)); g.rotate(.95 - Math.min(.5, T * .05)); g.scale(1.25, 1.25);
        g.fillStyle = '#ffd34d'; g.shadowColor = '#ff8a2b'; g.shadowBlur = 20; g.beginPath(); g.moveTo(-8, 16); g.lineTo(0, 32 + R() * 14); g.lineTo(8, 16); g.fill(); g.shadowBlur = 0; g.fillStyle = '#7b46ff'; g.beginPath(); g.moveTo(-9, 4); g.lineTo(-19, 20); g.lineTo(19, 20); g.lineTo(9, 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(17, -8, 9, 18); g.lineTo(-9, 18); g.quadraticCurveTo(-17, -8, 0, -30); g.fill(); g.fillStyle = '#cfd6f5'; g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(17, -8, 9, 18); g.lineTo(2, 18); g.quadraticCurveTo(10, -8, 0, -30); g.fill(); g.fillStyle = '#7b46ff'; g.beginPath(); g.arc(0, -5, 5, 0, 7); g.fill(); g.restore();
      };
      const show = (m, t, c = '') => { const e = $('#mult'); e.innerHTML = `<span class="${c}">${m.toFixed(2)}×</span><small class="${c || 'soft'}">${t}</small>`; e.style.setProperty('--gl', c === 'bad' ? '#ff4d6d' : m >= 10 ? '#ffd34d' : m >= 3 ? '#ff3d8b' : '#8d5bff'); };
      paint(1);
      // The server knows the crash point and never sends it early. We draw the curve and ask a few times a second.
      const over = r => { if (!live || live.end) return; live.end = r; live.m = r.out || r.point; if (r.out) { cheer(+r.out, live.s > 0 ? +r.pay : 0); btn.disabled = true; btn.textContent = `Cashed out ${live.s > 0 ? usd(+r.pay) : 'free bet'}`; } };
      const start = (id, s, elapsed) => {
        const L = live = { id, s, m: 1, t0: performance.now() - elapsed * 1000, end: null, beat: 1.5 }; btn.disabled = false; btn.classList.add('hot');
        const poll = async () => { if (live !== L || L.end || !alive()) return; const a = performance.now(); try { const r = await eng().crashPoll(); if (r?.done) over(r); else if (r) L.t0 = (a + performance.now()) / 2 - r.elapsed * 1000 + 250; else L.end = { point: L.m, out: null }; } catch { } setTimeout(poll, 350); }; setTimeout(poll, 60);
        const step = t => {
          if (!alive() || live !== L) return; const e = L.end; let m = Math.exp(Math.max(0, t - L.t0) / 1000 * .16);
          if (e && (!e.out || m >= e.point || m >= e.out * 1.5)) { const p = +e.point; paint(Math.max(1.01, p), 'bust'); show(p, e.out ? `You cashed out at ${(+e.out).toFixed(2)}×` : 'Crashed', e.out ? 'good' : 'bad'); const b = st.getBoundingClientRect(), a = games.crash.at; FX.crash(); FX.shake(st, !e.out); FX.spark({ x: b.left + a.x, y: b.top + a.y }, '#ff7a3c', 60, 12); if (!e.out) cheer(0, 0); addHist(p.toFixed(2) + '×', p >= 2); live = null; btn.classList.remove('hot'); btn.disabled = false; btn.textContent = 'Place bet'; return; }
          if (m >= L.beat) { L.beat *= 1.5; FX.tick(Math.min(30, m * 3)); } paint(Math.max(1.001, m), 'fly'); show(m, e ? `Cashed out at ${(+e.out).toFixed(2)}×` : 'Flying', e ? 'good' : ''); if (!e) btn.textContent = `Cash out ${worth(s, Math.floor(m * 100) / 100)}`; requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
      const o = Store.user?.open?.crash; if (o) start(o.id, +o.stake, o.t ? (Date.now() - o.t) / 1000 : +o.elapsed);
      return async () => {
        if (live) { if (live.end) return; btn.disabled = true; try { const r = await eng().crashCash(); if (r) over(r); } catch (e) { App.toast(e.message); if (live && !live.end) btn.disabled = false; } return; }
        const s = stake(), a = Math.floor(+$('#auto').value * 100) / 100; btn.disabled = true; const b = await bet('crash', { auto: a >= 1.01 ? a : null }); btn.disabled = false; if (b && alive()) start(b.id, s, 0);
      };
    },
  },
  /* ===== plinko ===== */
  plinko: {
    auto: 480, rate: true, main: 'Drop ball', edge: 'House keeps about 1%',
    ctl: () => `<div class="f">Risk${seg('risk', RISK, keep.risk)}</div><label class="f" for="rows"><span class="row">Rows<b class="push num" id="rn">${keep.rows}</b></span><input id="rows" class="rng" type="range" min="8" max="16" value="${keep.rows}"></label><p class="soft small" id="pi"></p>`,
    stage: '<canvas></canvas><div class="hist"></div>',
    go(st, btn, alive) {
      // The path comes from the server. Each hop is a real arc under constant gravity, with its own bounce off the peg.
      const G = 33, arcs = path => { const n = path.length, out = []; let t = 0, pos = 0, x = (R() - .5) * .12, y = -1.9, v = 0; const add = (x1, y1, peg) => { const T = (v + Math.sqrt(v * v + 2 * G * (y1 - y))) / G; out.push({ t, T, x0: x, y0: y, x1, v, peg }); t += T; x = x1; y = y1; }; for (let k = 0; k <= n; k++) { if (k === n) { add(pos, n - .1); break; } const d = path[k] ? 1 : -1, o = d * (.05 + R() * .15); add(pos + o, k + Math.abs(o) * .5, Math.round(pos + (k + 2) / 2)); v = 1.5 + R() * 2.6; pos += d / 2; } return out; };
      const balls = [], lit = new Map(); let lastC = 0, on = false, hit = -1, hitT = 0, sending = 0, M = [];
      const load = () => { M = Fair.board(keep.rows, keep.risk); $('#rn').textContent = keep.rows; const p = 2 / 2 ** keep.rows; $('#pi').textContent = `Pays ${Math.min(...M)}× to ${Math.max(...M).toLocaleString('en-US')}×. Top slot odds: 1 in ${Math.round(1 / p).toLocaleString('en-US')}.`; frame(); };
      const mix = i => { const k = Math.abs(i - keep.rows / 2) / (keep.rows / 2); return `hsl(${48 - k * 78} 100% ${58 - k * 4}%)`; }, lab = m => m >= 1000 ? m / 1000 + 'K' : String(m);
      const frame = () => {
        if (!alive()) return; const N = keep.rows, [g, w, h] = canvas(st), sp = Math.min((w - 16) / (N + 1.3), (h - 84) / (N + .9)), sy = Math.min(sp * 1.02, (h - 96) / N), x0 = w / 2, y0 = Math.max(34, (h - sy * N - 50) / 2), now = performance.now(), pr = Math.max(2.2, sp * .11), br = Math.max(5, sp * .25);
        for (let r = 0; r < N; r++) for (let c = 0; c < r + 3; c++) { const x = x0 + (c - (r + 2) / 2) * sp, y = y0 + r * sy, a = 1 - Math.min(1, (now - (lit.get(r * 40 + c) || -1e9)) / 420); if (a > 0) { g.fillStyle = `rgba(255,211,77,${a * .35})`; g.beginPath(); g.arc(x, y, pr + a * sp * .34, 0, 7); g.fill(); } g.fillStyle = a > 0 ? '#ffe79a' : '#fff'; g.beginPath(); g.arc(x, y, pr * (1 + a * .4), 0, 7); g.fill(); }
        const bh = Math.max(24, Math.min(36, sp * .8)); g.textAlign = 'center'; g.textBaseline = 'middle';
        M.forEach((m, i) => { const k = i === hit ? Math.max(0, 1 - (now - hitT) / 420) : 0, x = x0 + (i - N / 2) * sp, y = y0 + (N - .35) * sy + 8 + Math.sin(k * 3.14) * 11, c = mix(i); if (k) { g.shadowColor = c; g.shadowBlur = 30 * k; } g.fillStyle = c; g.beginPath(); g.roundRect(x - sp * .46, y, sp * .92, bh, 6); g.fill(); g.shadowBlur = 0; g.fillStyle = '#0005'; g.beginPath(); g.roundRect(x - sp * .46, y + bh - 4, sp * .92, 4, [0, 0, 6, 6]); g.fill(); g.fillStyle = '#23103f'; const t = lab(m); g.font = `800 ${Math.min(14, sp * .92 / Math.max(2.1, t.length * .64))}px Onest,sans-serif`; g.fillText(t, x, y + bh / 2 - 1); });
        g.textBaseline = 'alphabetic';
        const busy = balls.length > 12; for (const b of [...balls]) {
          const t = (now - b.t) / 1000 * (FX.calm ? 6 : 1.2), S = b.segs; while (b.i < S.length && t >= S[b.i].t + S[b.i].T) { const e = S[b.i]; if (b.i < N) { lit.set(b.i * 40 + e.peg, now); b.sq = now; if (balls.length < 8) FX.peg(e.v); } b.i++; }
          if (b.i >= S.length) { balls.splice(balls.indexOf(b), 1); hit = b.r.slot; hitT = now; const m = M[b.r.slot], q = st.getBoundingClientRect(); FX.spark({ x: q.left + x0 + (b.r.slot - N / 2) * sp, y: q.top + y0 + N * sy }, mix(b.r.slot), m >= 3 ? 40 : busy ? 4 : 10, m >= 3 ? 9 : 4); if (busy && now - lastC < 900) eng().landed(b.r); else { if (m >= 3) lastC = now; finish(b.r, true); } addHist(lab(m) + '×', m >= 1); continue; }
          const at = q => { let k = b.i; while (k > 0 && q < S[k].t) k--; const e = S[k], u = Math.max(0, q - e.t); return [x0 + (e.x0 + (e.x1 - e.x0) * u / e.T) * sp, y0 + (e.y0 - e.v * u + G * u * u / 2) * sy - br - pr * .6]; };
          for (let i = busy ? 0 : 5; i; i--) { const [x, y] = at(t - i * .022); g.globalAlpha = (1 - i / 6) * .22; g.fillStyle = b.c; g.beginPath(); g.arc(x, y, br * (1 - i * .09), 0, 7); g.fill(); } g.globalAlpha = 1;
          if (t < 0) continue; if (busy) { const [x, y] = at(t); g.drawImage(b.s, x - br, y - br, br * 2, br * 2); continue; }
          const [x, y] = at(t), k = Math.max(0, 1 - (now - b.sq) / 110), rx = br * (1 + k * .16), ry = br * (1 - k * .18), gr = g.createRadialGradient(x - br * .35, y - br * .4, br * .1, x, y, br * 1.1); gr.addColorStop(0, '#fff'); gr.addColorStop(.3, b.c); gr.addColorStop(1, b.d); if (!busy) { g.shadowColor = b.c; g.shadowBlur = 14; } g.fillStyle = gr; g.beginPath(); g.ellipse(x, y + (br - ry), rx, ry, 0, 0, 7); g.fill(); g.shadowBlur = 0;
        }
        const free = !balls.length && !sending; $('#rows').disabled = !free; if (free === $('#risk button').disabled) lock('#risk button', !free);
        if (balls.length || now - hitT < 500) requestAnimationFrame(frame); else on = false;
      };
      load(); segOn('risk', v => { keep.risk = v; load(); }); $('#rows').oninput = e => { keep.rows = +e.target.value; FX.tick(keep.rows - 8); load(); }; const ro = new ResizeObserver(() => { if (!alive()) return ro.disconnect(); if (!on) frame(); }); ro.observe(st);
      // Drops several balls with one request, then lets them go one after another.
      this.many = async n => {
        if (balls.length > 700) return 0; if (!Store.user && stake() > 0) { App.auth('signup'); return false; } sending++; $('#rows').disabled = true; lock('#risk button', true); const o = { rows: keep.rows, risk: keep.risk }; let l; try { l = await eng().drops(stake(), o, n); } catch (e) { App.toast(e.message); sending--; frame(); return false; } sending--;
        const stop = l.at(-1)?.stop; if (stop) { l.pop(); App.toast(stop); } if (!alive()) { l.forEach(r => eng().landed(r)); return false; } const gap = 1000 / +$('#bps').value, now = performance.now(); l.forEach((r, i) => { if (r.unlocked > 0) App.toast(`Bonus unlocked: ${usd(+r.unlocked)}`); balls.push({ r, segs: arcs(r.path), i: 0, sq: 0, t: now + i * gap, ...COLS[R() * 5 | 0] }); }); if (!on) { on = true; frame(); } return stop ? false : l.length;
      };
      return async () => { if (balls.length + sending > 90 || sending > 14) return 'full'; sending++; $('#rows').disabled = true; lock('#risk button', true); const r = await bet('plinko', { rows: keep.rows, risk: keep.risk }); sending--; if (!r) { if (alive()) frame(); return false; } if (!alive()) { eng().landed(r); return false; } balls.push({ r, segs: arcs(r.path), i: 0, sq: 0, t: performance.now(), ...COLS[R() * 5 | 0] }); if (!on) { on = true; frame(); } return true; };
    },
  },
  /* ===== mines ===== */
  mines: {
    main: 'Place bet',
    ctl: () => `<label class="f" for="mc"><span class="row">Mines<b class="push num" id="mn">${keep.count}</b></span><input id="mc" class="rng" type="range" min="1" max="24" value="${keep.count}"></label><p id="mi" class="soft small">Find gems to raise the payout. Hit a mine and the bet is gone.</p>`,
    more: '<button id="rand" class="btn wide" type="button" disabled>Pick a random tile</button>',
    stage: `<div class="mines">${Array.from({ length: 25 }, (_, i) => `<button type="button" data-c="${i}" disabled aria-label="Tile ${i + 1}"><span class="in"><i></i><i></i></span></button>`).join('')}</div>`,
    go(st, btn, alive) {
      let r = null, busy = false; const cells = [...st.querySelectorAll('[data-c]')], mc = $('#mc'), rand = $('#rand'), face = (c, h, k) => { c.querySelector('i:last-child').innerHTML = h; c.classList.add('open', k); };
      const end = e => { cells.forEach((c, i) => { c.disabled = true; if (!c.classList.contains('open')) { c.style.setProperty('--d', (i % 5 + (i / 5 | 0)) * 35 + 'ms'); face(c, e.mines.includes(i) ? MINE : GEM, 'dim'); } }); addHist(e.mult > 0 ? (+e.mult).toFixed(2) + '×' : 'Mine', e.mult > 0); cheer(+e.mult, r.s > 0 ? +e.pay : 0); $('#mi').textContent = e.mine ? 'Boom. That tile was a mine.' : `Cashed out at ${(+e.mult).toFixed(2)}×.`; r = null; btn.textContent = 'Place bet'; btn.disabled = false; mc.disabled = false; rand.disabled = true; };
      const status = (m, next) => { btn.disabled = false; btn.textContent = `Cash out ${worth(r.s, m)}`; $('#mi').textContent = `${m.toFixed(2)}× now. Next gem pays ${next.toFixed(2)}×.`; };
      const begin = s => { r = { s, n: 0 }; cells.forEach(c => { c.className = ''; c.style.removeProperty('--d'); c.disabled = false; }); mc.disabled = true; btn.disabled = true; rand.disabled = false; btn.textContent = 'Pick a tile'; };
      mc.oninput = () => { keep.count = +mc.value; $('#mn').textContent = mc.value; FX.tick(keep.count); $('#mi').textContent = `First gem pays ${Fair.minesMult(keep.count, 1).toFixed(2)}×.`; };
      const o = Store.user?.open?.mines; if (o) { begin(+o.stake); mc.value = keep.count = o.count; $('#mn').textContent = o.count; o.opened.forEach(i => { face(cells[i], GEM, 'gem'); cells[i].disabled = true; }); r.n = o.opened.length; if (r.n) status(+o.mult, Fair.minesMult(o.count, r.n + 1)); }
      const pick = async c => {
        if (!c || !r || busy || c.classList.contains('open')) return; busy = true; c.classList.add('wait');
        try { const x = await eng().minesOpen(+c.dataset.c); if (!alive()) return; c.classList.remove('wait'); c.disabled = true; face(c, x.mine ? MINE : GEM, x.mine ? 'boom' : 'gem'); if (x.mine) { FX.crash(); FX.shake(st, true); FX.spark(c, '#ff4d6d', 60, 12); } else { r.n++; FX.gem(r.n); FX.spark(c, '#19f5a0', 20, 6); } if (x.done) end(x); else status(+x.mult, +x.next); } catch (x) { c.classList.remove('wait'); App.toast(x.message); } finally { busy = false; }
      };
      st.addEventListener('click', e => pick(e.target.closest('[data-c]'))); rand.onclick = () => { const l = cells.filter(c => !c.classList.contains('open')); pick(l[R() * l.length | 0]); };
      return async () => {
        if (busy) return; busy = true; btn.disabled = true;
        try { if (r) { const x = await eng().minesCash(); if (alive()) end(x); } else { const s = stake(), b = await bet('mines', { count: keep.count }); if (b && alive()) begin(s); else btn.disabled = false; } } catch (x) { App.toast(x.message); btn.disabled = false; } finally { busy = false; }
      };
    },
  },
  /* ===== dice ===== */
  dice: {
    auto: 260, main: 'Roll',
    ctl: () => '<p class="soft small">Drag the slider. You win when the roll lands in the green.</p>',
    stage: `<div class="hist"></div><div class="dice"><div class="big" id="roll">50.00</div><div class="track" style="--t:50%"><span class="mark num" style="left:50%">50.00</span><input id="tg" type="range" min="2" max="97" value="50" aria-label="Roll at least"></div><div class="scale"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div><div class="facts"><div>Roll at least<b id="d1"></b></div><div>Pays<b id="d2"></b></div><div>Win chance<b id="d3"></b></div></div></div>`,
    go(st, btn, alive) {
      const tg = $('#tg'), mult = () => Fair.diceMult(+tg.value), up = () => { $('.track').style.setProperty('--t', tg.value + '%'); $('#d1').textContent = tg.value; $('#d2').textContent = mult().toFixed(2) + '×'; $('#d3').textContent = 100 - tg.value + '%'; }; tg.oninput = () => { up(); FX.tick(tg.value / 10); }; up(); let busy = false;
      return async () => { if (busy) return true; busy = true; btn.disabled = !games.dice.running; const r = await bet('dice', { over: +tg.value }); if (r) { const v = +r.roll, ok = r.mult > 0; if (alive()) { $('.mark').style.left = v + '%'; $('.mark').className = 'mark num'; $('.mark').textContent = v.toFixed(2); } for (let i = 0; i < 7 && alive(); i++) { $('#roll').textContent = (R() * 100).toFixed(2); FX.tick(i); await wait(42); } if (alive()) { $('#roll').textContent = v.toFixed(2); $('#roll').className = 'big hitn ' + (ok ? 'good' : 'bad'); $('.mark').classList.add(ok ? 'ok' : 'no'); FX.spark($('.mark'), ok ? '#19f5a0' : '#ff4d6d', 22, 6); addHist(v.toFixed(2), ok); finish(r, games.dice.running); } else eng().landed(r); } if (alive()) btn.disabled = false; busy = false; return !!r; };
    },
  },
};
window.Games = {
  html: id => { const G = games[id]; return `<div class="play g-${id}"><div class="ctl">${G.auto ? seg('mode', [['manual', 'Manual'], ['auto', 'Auto']], 'manual') : ''}<label class="f" for="stake"><span class="row">Bet amount<span class="push soft small" id="have"></span></span><span class="amt"><input id="stake" type="number" inputmode="decimal" min="0" step="any" value="${Store.usd() >= 5 ? 5 : 0}"><button type="button" data-m=".5" aria-label="Half">½</button><button type="button" data-m="2" aria-label="Double">2×</button><button type="button" data-max>Max</button><button type="button" data-free class="free">Free</button></span></label>${G.ctl()}${G.auto ? '<label class="f" for="nb" id="nbw" hidden>Number of bets<input id="nb" type="number" inputmode="numeric" min="0" value="0"><span class="soft small">0 keeps going until you stop.</span></label>' : ''}${G.rate ? '<label class="f" for="bps" id="bpsw" hidden><span class="row">Balls per second<b class="push num" id="bpsn">10</b></span><input id="bps" class="rng" type="range" min="1" max="${Store.basic ? 10 : 100}" value="10"></label>' : ''}<button id="gobet" class="btn go wide big1" type="button">${G.main}</button>${G.more || ''}</div><div class="stage">${typeof G.stage === 'function' ? G.stage() : G.stage}</div></div><div class="gbar"><a href="#fair">${icon('shield')}Fairness</a><span class="soft small push">${G.edge ? G.edge : id === 'chicken' ? `House keeps ${+(CONFIG.chickenEdge * 100).toFixed(2)}%` : id === 'towers' ? `House keeps ${+(CONFIG.towersEdge * 100).toFixed(2)}%` : id === 'blackjack' ? 'House keeps about 0.7% with good play, 5 to 6% on side bets' : `House keeps about ${+(CONFIG.edge * 100).toFixed(2)}%`}. Most a bet can win: ${usd(CONFIG.maxWin).replace('.00', '')}. $0 bets win nothing.</span></div>`; },
  mount(id) {
    hist.length = 0; const G = games[id], st = $('.stage'), btn = $('#gobet'), alive = () => st.isConnected, act = G.go(st, btn, alive); G.running = false; let mode = 'manual';
    const label = () => { btn.textContent = mode === 'auto' ? (G.running ? 'Stop autobet' : 'Start autobet') : G.main; btn.classList.toggle('stop', G.running); };
    btn.onclick = async () => {
      if (mode !== 'auto') return act(); if (G.running) { G.running = false; label(); return; }
      G.running = true; label(); let n = Math.floor(+$('#nb').value) || 0; if (n <= 0) n = Infinity; const count = () => { if (alive() && n < Infinity) $('#nb').value = Math.max(0, n); }; lock('#mode button', true);
      if (G.rate) { // drops on a steady beat, without waiting for the last ball
        while (G.running && n > 0 && alive()) { const t0 = performance.now(), bps = +$('#bps').value, k = Math.min(n, Math.max(1, Math.round(bps / 5))), got = await G.many(k); if (got === false) break; if (got > 0) { n -= got; count(); } await new Promise(r => setTimeout(r, Math.max(0, 1000 * k / bps - (performance.now() - t0)))); }
      } else while (G.running && n > 0 && alive()) { if (await act() === false) break; n--; count(); await wait(G.auto); }
      G.running = false; if (alive()) { label(); lock('#mode button', false); }
    };
    if (G.auto) segOn('mode', v => { mode = v; $('#nbw').hidden = v !== 'auto'; if (G.rate) $('#bpsw').hidden = v !== 'auto'; label(); });
    if (G.rate) $('#bps').oninput = e => { $('#bpsn').textContent = e.target.value; FX.tick(+e.target.value); };
    const have = () => { const h = $('#have'); if (h) h.textContent = Store.user ? usd(Store.usd()) : 'Free play'; }; have(); this.have = have;
    $('.amt').addEventListener('click', e => { const m = e.target.dataset.m; if ('max' in e.target.dataset) { $('#stake').value = Math.floor(Math.min(Store.usd(), CONFIG.maxBet) * 100) / 100; FX.tap(); } if ('free' in e.target.dataset) { $('#stake').value = 0; FX.tap(); } if (m) { $('#stake').value = Math.round(stake() * m * 100) / 100; FX.tap(); } });
  },
  have() { }, add: (id, g) => { games[id] = g; },
};
window.GH = { $, usd, wait, R, stake, bet, eng, cheer, finish, addHist, seg, segOn, lock, card: c => { const d = document.createElement('div'); d.className = 'pc'; d.innerHTML = `<span><i class="pf ${(c / 13 | 0) % 2 ? 'red' : ''}"><b>${['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][c % 13]}</b><u>${'♠♥♣♦'[c / 13 | 0]}</u><em>${'♠♥♣♦'[c / 13 | 0]}</em></i><i class="pb"></i></span>`; return d; } };
}
