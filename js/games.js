// Four games. Store decides every result; this file only animates it.
{
const $ = (s, r = document) => r.querySelector(s), usd = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wait = ms => new Promise(r => setTimeout(r, FX.calm ? Math.min(ms, 60) : ms));
const betBox = () => `<label class="f" for="stake"><span class="row">Bet amount<span class="push soft small" id="have"></span></span><span class="amt"><input id="stake" type="number" inputmode="decimal" min="0" step="any" value="${Store.usd() >= 5 ? 5 : 0}"><button type="button" data-m=".5" aria-label="Half">½</button><button type="button" data-m="2" aria-label="Double">2×</button><button type="button" data-free class="free">Free</button></span></label>`;
const canvas = st => { const c = $('canvas', st), g = c.getContext('2d'), d = Math.min(2, devicePixelRatio || 1); const r = st.getBoundingClientRect(); c.width = r.width * d; c.height = r.height * d; g.setTransform(d, 0, 0, d, 0, 0); return [g, r.width, r.height]; };
const stake = () => +$('#stake').value;
const worth = (s, m) => s > 0 ? usd(s * m) : 'free bet'; // $0 bets play the same, they just pay nothing
// Free play for visitors with no account: $0 bets only, nothing is saved or paid.
const Guest = {
  o: {}, landed() { }, f: n => [...crypto.getRandomValues(new Uint32Array(n))].map(x => x / 2 ** 32),
  async play(g, s, o = {}) {
    const f = this.f(24), r = { id: 'guest', pay: 0, unlocked: 0 };
    if (g === 'dice') { const roll = Fair.dice(f[0]); return { ...r, roll, mult: roll >= o.over ? Fair.diceMult(o.over) : 0 }; }
    if (g === 'plinko') { const path = Fair.plinko(f), slot = path.reduce((a, b) => a + b, 0); return { ...r, path, slot, mult: Fair.plinkoMults[slot] }; }
    this.o[g] = g === 'mines' ? { mines: Fair.mines(f, o.count), n: 0 } : { point: Fair.crash(f[0]), auto: o.auto, t: Date.now() }; return r;
  },
  async minesOpen(c) { const m = this.o.mines, k = m.mines.length; if (m.mines.includes(c)) return { done: true, mine: true, mines: m.mines, mult: 0, pay: 0 }; m.n++; const mult = Fair.minesMult(k, m.n); return m.n === 25 - k ? { done: true, mines: m.mines, mult, pay: 0 } : { done: false, mult, next: Fair.minesMult(k, m.n + 1) }; },
  async minesCash() { const m = this.o.mines; return { done: true, mines: m.mines, mult: Fair.minesMult(m.mines.length, m.n), pay: 0 }; },
  at() { return Math.exp((Date.now() - this.o.crash.t) / 1000 * .16); },
  async crashPoll() { const c = this.o.crash, m = this.at(); return c.auto && c.auto <= c.point && m >= c.auto ? { done: true, point: c.point, out: c.auto, pay: 0 } : m >= c.point ? { done: true, point: c.point, out: null, pay: 0 } : { done: false, elapsed: (Date.now() - c.t) / 1000 }; },
  async crashCash() { const r = await this.crashPoll(); return r.done ? r : { done: true, point: this.o.crash.point, out: Math.min(this.o.crash.point, Math.floor(this.at() * 100) / 100), pay: 0 }; },
};
const eng = () => Store.user ? Store : Guest;
const bet = async (id, o) => { if (!Store.user && stake() > 0) { App.auth('signup'); return null; } try { const b = await eng().play(id, stake(), o); if (b.unlocked > 0) { App.toast(`Bonus unlocked: ${usd(+b.unlocked)}`); FX.burst(100); } return b; } catch (e) { App.toast(e.message); return null; } };
const cheer = m => { if (m > 1) { FX.win(m >= 5); FX.burst(Math.min(140, 24 + m * 8), $('.stage')); } else FX.lose(); };
const finish = r => { eng().landed(r); cheer(r.mult); };
const hist = []; const addHist = (m, ok) => { hist.unshift([m, ok]); hist.length = Math.min(5, hist.length); const h = $('.hist'); if (h) h.innerHTML = hist.map(x => `<span class="${x[1] ? 'good' : 'soft'}">${x[0]}</span>`).join(''); };

const GEM = '<svg viewBox="-22 -22 44 44"><path d="M-20-8-10-20h20L20-8 0 20z" fill="#7dffd4"/><path d="M-20-8H20L0 20z" fill="#12d98a"/><path d="M-9-8H9L0 20zM-10-20 0-8-20-8z" fill="#d8fff1"/></svg>';
const MINE = '<svg viewBox="-26 -26 52 52"><path d="M0-25v50M-25 0h50M-18-18l36 36M18-18l-36 36" stroke="#ff4d6d" stroke-width="6" stroke-linecap="round"/><circle r="17" fill="#ff4d6d"/><circle r="8" fill="#5c0a25"/><circle cx="-6" cy="-7" r="4" fill="#fff"/></svg>';

const games = {
  crash: {
    ctl: `<label class="f" for="auto">Cash out automatically at<input id="auto" type="number" inputmode="decimal" min="1.01" step="0.1" value="2"></label>`,
    stage: `<canvas></canvas><div class="hist"></div><div class="big" id="mult">1.00×<small class="soft">Place a bet to launch</small></div>`,
    go(st, btn, alive) {
      let live = null;
      const paint = (m, state) => {
        const [g, w, h] = canvas(st), top = Math.max(2, m * 1.25), px = 26, py = h - 26, n = 60, T = Math.log(m) / .16 || .01, span = Math.max(4, T * 1.15);
        g.strokeStyle = '#352d72'; g.fillStyle = '#b9b3e0'; g.font = '600 13px Onest,sans-serif';
        for (let i = 0; i < 5; i++) { const y = py - i * (h - 80) / 4; g.beginPath(); g.moveTo(px + 26, y); g.lineTo(w, y); g.stroke(); g.fillText((1 + (top - 1) * i / 4).toFixed(1) + '×', 10, y + 4); }
        const X = t => px + 26 + t / span * (w - px - 80), Y = v => py - (v - 1) / (top - 1) * (h - 80), col = state === 'bust' ? '#ff4d6d' : '#ffc83d';
        g.beginPath(); g.moveTo(X(0), Y(1)); for (let i = 1; i <= n; i++) { const t = T * i / n; g.lineTo(X(t), Y(Math.exp(t * .16))); }
        g.lineWidth = 7; g.lineCap = 'round'; g.strokeStyle = col; g.stroke(); g.lineTo(X(T), py); g.lineTo(X(0), py); g.fillStyle = col + '30'; g.fill();
        g.save(); g.translate(X(T), Y(m)); g.rotate(.9 - Math.min(.5, T * .05));
        if (state === 'bust') { g.fillStyle = '#ff4d6d'; for (let i = 0; i < 9; i++) { g.rotate(.7); g.fillRect(12, -3, 18, 6); } }
        else { g.fillStyle = '#ff8a2b'; g.beginPath(); g.moveTo(-8, 16); g.lineTo(0, 34 + Math.random() * 10); g.lineTo(8, 16); g.fill(); g.fillStyle = '#7b46ff'; g.beginPath(); g.moveTo(-9, 4); g.lineTo(-19, 20); g.lineTo(19, 20); g.lineTo(9, 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(17, -8, 9, 18); g.lineTo(-9, 18); g.quadraticCurveTo(-17, -8, 0, -30); g.fill(); g.fillStyle = '#7b46ff'; g.beginPath(); g.arc(0, -5, 5, 0, 7); g.fill(); }
        g.restore();
      };
      const show = (m, t, c = '') => { $('#mult').innerHTML = `<span class="${c}">${m.toFixed(2)}×</span><small class="${c || 'soft'}">${t}</small>`; };
      paint(1);
      // The server knows the crash point and never sends it early. We draw the curve and ask twice a second.
      const over = r => { if (!live || live.end) return; live.end = r; live.m = r.out || r.point; if (r.out) { cheer(r.out); btn.disabled = true; btn.textContent = `Cashed out ${live.s > 0 ? usd(+r.pay) : 'free bet'}`; } };
      const start = (id, s, elapsed) => {
        const L = live = { id, s, m: 1, t0: performance.now() - elapsed * 1000, end: null }; btn.disabled = false;
        const poll = async () => { if (live !== L || L.end || !alive()) return; const a = performance.now(); try { const r = await eng().crashPoll(); if (r?.done) over(r); else if (r) L.t0 = (a + performance.now()) / 2 - r.elapsed * 1000 + 250; else L.end = { point: L.m, out: null }; } catch { } setTimeout(poll, 350); }; setTimeout(poll, 60);
        const step = t => {
          if (!alive() || live !== L) return; const e = L.end; let m = Math.exp(Math.max(0, t - L.t0) / 1000 * .16);
          if (e && (!e.out || m >= e.point || m >= e.out * 1.5)) { const p = +e.point; paint(Math.max(1.01, p), 'bust'); show(p, e.out ? `You cashed out at ${(+e.out).toFixed(2)}×` : 'Crashed', e.out ? 'good' : 'bad'); if (!e.out) FX.lose(); addHist(p.toFixed(2) + '×', p >= 2); live = null; btn.disabled = false; btn.textContent = 'Place bet'; return; }
          paint(Math.max(1.001, m)); show(m, e ? `Cashed out at ${(+e.out).toFixed(2)}×` : 'Flying', e ? 'good' : ''); if (!e) btn.textContent = `Cash out ${worth(s, Math.floor(m * 100) / 100)}`; requestAnimationFrame(step);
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
  plinko: {
    ctl: '<p class="soft small">12 rows. Edge slots pay the most. You can drop several balls at once.</p>',
    stage: '<canvas></canvas><div class="hist"></div>',
    go(st, btn, alive) {
      const balls = []; let on = false, hit = -1, hitT = 0; const M = Fair.plinkoMults, col = m => m >= 10 ? '#ff3d6e' : m >= 2 ? '#ff8a2b' : m >= 1 ? '#ffc83d' : '#6b5cc8';
      const frame = () => {
        if (!alive()) return; const [g, w, h] = canvas(st), sp = Math.min((w - 20) / 13.4, (h - 100) / 13), x0 = w / 2, y0 = 44, now = performance.now();
        g.fillStyle = '#fff'; for (let r = 0; r < 12; r++) for (let c = 0; c < r + 3; c++) { g.beginPath(); g.arc(x0 + (c - (r + 2) / 2) * sp, y0 + r * sp, Math.max(2.4, sp * .1), 0, 7); g.fill(); }
        g.textAlign = 'center'; g.font = `700 ${Math.max(10, Math.min(14, sp * .4))}px Onest,sans-serif`;
        M.forEach((m, i) => { const dy = i === hit && now - hitT < 260 ? 7 : 0, x = x0 + (i - 6) * sp, y = y0 + 11.7 * sp + dy; g.fillStyle = col(m); g.beginPath(); g.roundRect(x - sp * .46, y, sp * .92, Math.max(24, sp * .7), 6); g.fill(); g.fillStyle = m < 1 ? '#fff' : '#1c1236'; g.fillText(m, x, y + Math.max(24, sp * .7) / 2 + 5); });
        for (const b of [...balls]) {
          const p = (now - b.t) / (FX.calm ? 25 : 170), k = Math.floor(p), f = p - k;
          if (k !== b.k) { b.k = k; if (k < 12) FX.tick(); }
          if (k >= 12) { balls.splice(balls.indexOf(b), 1); hit = b.slot; hitT = now; finish(b.r); addHist(M[b.slot] + '×', M[b.slot] >= 1); continue; }
          const pos = n => b.path.slice(0, n).reduce((a, d) => a + (d ? .5 : -.5), 0), x = x0 + (pos(k) + (pos(k + 1) - pos(k)) * f) * sp, y = y0 + (k - .35 + f * f * 1.35 - f * .35) * sp - Math.sin(f * Math.PI) * sp * .18;
          g.fillStyle = '#0006'; g.beginPath(); g.arc(x + 2, y + 4, sp * .25, 0, 7); g.fill(); g.fillStyle = '#ff3d8b'; g.beginPath(); g.arc(x, y, sp * .25, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - sp * .08, y - sp * .08, sp * .07, 0, 7); g.fill();
        }
        if (balls.length || now - hitT < 400) requestAnimationFrame(frame); else on = false;
      };
      frame();
      let sending = 0;
      return async () => { if (balls.length + sending > 11) return; sending++; const r = await bet('plinko'); sending--; if (!r) return; if (!alive()) return eng().landed(r); balls.push({ r, path: r.path, slot: r.slot, t: performance.now(), k: -1 }); if (!on) { on = true; frame(); } };
    },
  },
  mines: {
    ctl: `<label class="f" for="mc">Mines<select id="mc">${[1, 3, 5, 8, 12, 18, 24].map(n => `<option${n === 3 ? ' selected' : ''}>${n}</option>`).join('')}</select></label><p id="mi" class="soft small">Find gems to raise the payout. Hit a mine and the bet is gone.</p>`,
    stage: `<div class="mines">${Array.from({ length: 25 }, (_, i) => `<button type="button" data-c="${i}" disabled aria-label="Tile ${i + 1}"></button>`).join('')}</div>`,
    go(st, btn, alive) {
      let r = null, busy = false; const cells = [...st.querySelectorAll('[data-c]')];
      const end = e => { cells.forEach((c, i) => { c.disabled = true; if (!c.classList.contains('open')) { c.innerHTML = e.mines.includes(i) ? MINE : GEM; c.classList.add('dim'); } }); cheer(e.mult); $('#mi').textContent = e.mine ? 'Boom. That tile was a mine.' : `${r.s > 0 ? `You won ${usd(+e.pay)}` : 'Free bet finished'} at ${(+e.mult).toFixed(2)}×.`; r = null; btn.textContent = 'Place bet'; btn.disabled = false; $('#mc').disabled = false; };
      const status = (m, next) => { btn.disabled = false; btn.textContent = `Cash out ${worth(r.s, m)}`; $('#mi').textContent = `${m.toFixed(2)}× now. Next gem pays ${next.toFixed(2)}×.`; };
      const begin = s => { r = { s }; cells.forEach(c => { c.className = ''; c.innerHTML = ''; c.disabled = false; }); $('#mc').disabled = true; btn.disabled = true; btn.textContent = 'Pick a tile'; };
      const o = Store.user?.open?.mines; if (o) { begin(+o.stake); if (![...$('#mc').options].some(x => +x.value === o.count)) $('#mc').add(new Option(o.count)); $('#mc').value = o.count; o.opened.forEach(i => { cells[i].classList.add('open'); cells[i].disabled = true; cells[i].innerHTML = GEM; }); if (o.opened.length) status(+o.mult, Fair.minesMult(o.count, o.opened.length + 1)); }
      st.addEventListener('click', async e => {
        const c = e.target.closest('[data-c]'); if (!c || !r || busy || c.classList.contains('open')) return; busy = true;
        try { const x = await eng().minesOpen(+c.dataset.c); if (!alive()) return; c.classList.add('open'); c.disabled = true; c.innerHTML = x.mine ? MINE : GEM; if (!x.mine) FX.tap(); if (x.done) end(x); else status(+x.mult, +x.next); } catch (x) { App.toast(x.message); } finally { busy = false; }
      });
      return async () => {
        if (busy) return; busy = true; btn.disabled = true;
        try { if (r) { const x = await eng().minesCash(); if (alive()) end(x); } else { const s = stake(), b = await bet('mines', { count: +$('#mc').value }); if (b && alive()) begin(s); else btn.disabled = false; } } catch (x) { App.toast(x.message); btn.disabled = false; } finally { busy = false; }
      };
    },
  },
  dice: {
    ctl: '<p class="soft small">Drag the slider. You win when the roll lands in the green.</p>',
    stage: `<div class="hist"></div><div class="dice"><div class="big" id="roll">50.00</div><div class="track" style="--t:50%"><span class="mark num" style="left:50%">50.00</span><input id="tg" type="range" min="2" max="97" value="50" aria-label="Roll over"></div><div class="facts"><div>Roll at least<b id="d1"></b></div><div>Pays<b id="d2"></b></div><div>Win chance<b id="d3"></b></div></div></div>`,
    go(st, btn, alive) {
      const tg = $('#tg'), mult = () => Fair.diceMult(+tg.value), up = () => { $('.track').style.setProperty('--t', tg.value + '%'); $('#d1').textContent = tg.value; $('#d2').textContent = mult().toFixed(2) + '×'; $('#d3').textContent = 100 - tg.value + '%'; }; tg.oninput = up; up();
      return async () => { btn.disabled = true; const r = await bet('dice', { over: +tg.value }); if (r) { const v = +r.roll, ok = r.mult > 0; if (alive()) { $('.mark').style.left = v + '%'; $('.mark').textContent = v.toFixed(2); } for (let i = 0; i < 8 && alive(); i++) { $('#roll').textContent = (Math.random() * 100).toFixed(2); FX.tick(); await wait(50); } if (alive()) { $('#roll').textContent = v.toFixed(2); $('#roll').className = 'big ' + (ok ? 'good' : 'bad'); addHist(v.toFixed(2), ok); finish(r); } else eng().landed(r); } btn.disabled = false; };
    },
  },
};
const plinkoBack = () => { let c = 1, t = 0; for (let i = 0; i <= 12; i++) { t += c * Fair.plinkoMults[i]; c = c * (12 - i) / (i + 1); } return +(t / 40.96).toFixed(1); };
window.Games = {
  html: id => `<div class="play"><div class="ctl">${betBox()}${games[id].ctl}<button id="gobet" class="btn go wide" type="button">${id === 'plinko' ? 'Drop ball' : id === 'dice' ? 'Roll' : 'Place bet'}</button><p class="soft small">Bet $0 to play free, even without an account. Free bets win nothing. All money here is play money. ${id === 'plinko' ? `This board pays back ${plinkoBack()}% on average.` : `The house keeps ${+(CONFIG.edge * 100).toFixed(2)}% on average.`}</p></div><div class="stage">${games[id].stage}</div></div>`,
  mount(id) {
    hist.length = 0; const st = $('.stage'), btn = $('#gobet'), alive = () => st.isConnected, act = games[id].go(st, btn, alive);
    btn.onclick = act; const have = () => { const h = $('#have'); if (h) h.textContent = Store.user ? usd(Store.usd()) : 'Free play'; }; have(); this.have = have;
    $('.amt').addEventListener('click', e => { const m = e.target.dataset.m; if ('free' in e.target.dataset) { $('#stake').value = 0; FX.tap(); } if (m) { $('#stake').value = Math.round(stake() * m * 100) / 100; FX.tap(); } });
  },
  have() { },
};
}
