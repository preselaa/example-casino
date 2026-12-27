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
    const f = this.f(24), r = { id: 'guest', pay: 0, unlocked: 0 };
    if (g === 'dice') { const roll = Fair.dice(f[0]); return { ...r, roll, mult: roll >= o.over ? Fair.diceMult(o.over) : 0 }; }
    if (g === 'plinko') { const path = Fair.plinko(f, o.rows), slot = path.reduce((a, b) => a + b, 0); return { ...r, path, slot, mult: Fair.board(o.rows, o.risk)[slot] }; }
    this.o[g] = g === 'mines' ? { mines: Fair.mines(f, o.count), n: 0 } : g === 'chicken' ? { cars: Fair.cars(f, Fair.DANGER[o.level]), n: 0 } : { point: Fair.crash(f[0]), auto: o.auto, t: Date.now() }; return r;
  },
  async minesOpen(c) { const m = this.o.mines, k = m.mines.length; if (m.mines.includes(c)) return { done: true, mine: true, mines: m.mines, mult: 0, pay: 0 }; m.n++; const mult = Fair.minesMult(k, m.n); return m.n === 25 - k ? { done: true, mines: m.mines, mult, pay: 0 } : { done: false, mult, next: Fair.minesMult(k, m.n + 1) }; },
  async minesCash() { const m = this.o.mines; return { done: true, mines: m.mines, mult: Fair.minesMult(m.mines.length, m.n), pay: 0 }; },
  async chickenGo() { const c = this.o.chicken, d = c.cars.length, lane = c.n; if (c.cars.includes(lane)) return { done: true, hit: true, lane, mult: 0, pay: 0 }; c.n++; return { done: c.n === 20 - d, hit: false, lane, mult: Fair.chickenMult(d, c.n), pay: 0 }; },
  async chickenCash() { const c = this.o.chicken; return { done: true, mult: Fair.chickenMult(c.cars.length, c.n), pay: 0 }; },
  at() { return Math.exp((Date.now() - this.o.crash.t) / 1000 * .16); },
  async crashPoll() { const c = this.o.crash, m = this.at(); return c.auto && c.auto <= c.point && m >= c.auto ? { done: true, point: c.point, out: c.auto, pay: 0 } : m >= c.point ? { done: true, point: c.point, out: null, pay: 0 } : { done: false, elapsed: (Date.now() - c.t) / 1000 }; },
  async crashCash() { const r = await this.crashPoll(); return r.done ? r : { done: true, point: this.o.crash.point, out: Math.min(this.o.crash.point, Math.floor(this.at() * 100) / 100), pay: 0 }; },
};
const eng = () => Store.user ? Store : Guest;
const bet = async (id, o) => { if (!Store.user && stake() > 0) { App.auth('signup'); return null; } try { const b = await eng().play(id, stake(), o); if (b.unlocked > 0) { App.toast(`Bonus unlocked: ${usd(+b.unlocked)}`); FX.burst(100); } return b; } catch (e) { App.toast(e.message); return null; } };

/* ---------- the win moment ---------- */
const cheer = (m, paid, quiet) => {
  const st = $('.stage'); if (!st) return; st.classList.remove('won', 'lost'); st.offsetWidth;
  if (m <= 1) { if (!quiet) $('.pop', st)?.remove(); st.classList.add('lost'); if (!quiet) FX.lose(); return; }
  const big = m >= 10, huge = m >= 50; st.classList.add('won'); if (quiet && m < 3) { FX.gem(Math.min(12, m * 3)); return; }
  $('.pop', st)?.remove(); const p = document.createElement('div'); p.className = 'pop' + (big ? ' big' : ''); p.innerHTML = `${big ? `<em>${huge ? 'Huge win' : 'Big win'}</em>` : ''}<b>${m.toFixed(2)}×</b><span></span>`; st.append(p); setTimeout(() => p.remove(), big ? 3000 : 1700);
  const s = $('span', p); if (!(paid > 0)) s.textContent = 'Free bet'; else { const t0 = performance.now(), go = t => { const k = FX.calm ? 1 : Math.min(1, (t - t0) / (big ? 1300 : 500)); s.textContent = usd(paid * (1 - (1 - k) ** 3)); if (k < 1 && p.isConnected) requestAnimationFrame(go); }; requestAnimationFrame(go); const b = $('.bal'); b?.classList.remove('up'); b?.offsetWidth; b?.classList.add('up'); }
  FX.win(m >= 5); FX.spark(p, '#19f5a0', 34, 9); { const q = st.getBoundingClientRect(), n = Math.min(75, 14 + m * 3); FX.burst(n, { x: q.left + q.width * .12, y: q.bottom - 30, w: 40 }); FX.burst(n, { x: q.right - q.width * .12, y: q.bottom - 30, w: 40 }); } if (big) { FX.fireworks(huge ? 12 : 6, '#ffd34d'); FX.shake(st, huge); }
};
const finish = (r, quiet) => { eng().landed(r); cheer(+r.mult, +r.pay, quiet); };
const hist = []; const addHist = (m, ok) => { hist.unshift([m, ok]); hist.length = Math.min(6, hist.length); const h = $('.hist'); if (h) h.innerHTML = hist.map(x => `<span class="${x[1] ? 'g' : ''}">${x[0]}</span>`).join(''); };

const GEM = '<svg viewBox="-22 -22 44 44"><path d="M-20-8-10-20h20L20-8 0 20z" fill="#7dffd4"/><path d="M-20-8H20L0 20z" fill="#12d98a"/><path d="M-9-8H9L0 20zM-10-20 0-8-20-8z" fill="#d8fff1"/></svg>';
const MINE = '<svg viewBox="-26 -26 52 52"><path d="M0-25v50M-25 0h50M-18-18l36 36M18-18l-36 36" stroke="#ff4d6d" stroke-width="6" stroke-linecap="round"/><circle r="17" fill="#ff4d6d"/><circle r="8" fill="#5c0a25"/><circle cx="-6" cy="-7" r="4" fill="#fff"/></svg>';
const seg = (id, items, on) => `<div class="seg" id="${id}" role="radiogroup">${items.map(([v, t]) => `<button type="button" role="radio" aria-checked="${v === on}" data-s="${v}" class="${v === on ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const segOn = (id, f) => $('#' + id).addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b || b.disabled) return; [...b.parentElement.children].forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); FX.tap(); f(b.dataset.s); });
const lock = (sel, v) => document.querySelectorAll(sel).forEach(e => e.disabled = v);
const RISK = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['expert', 'Expert']], keep = { rows: 16, risk: 'medium', level: 'easy', count: 3 };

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
      const put = i => { const h = $('#hen'); h.style.left = i < 0 ? 'calc(var(--walk) / 2)' : X(i); const view = st.clientWidth, walk = w.firstElementChild.offsetWidth, x = i < 0 ? 0 : walk + i * LW() + LW() / 2; w.style.transform = `translateX(${-Math.max(0, Math.min(x - view * .36, w.scrollWidth - view))}px)`; [...w.querySelectorAll('.ln')].forEach((l, k) => { l.classList.toggle('done', k < i); l.classList.toggle('here', k === i); l.classList.toggle('next', !!r && k === i + 1); }); };
      const net = m => { const s = r?.s || 0; $('#netl').textContent = `Total profit (${(m || 1).toFixed(2)}×)`; $('#net').textContent = usd(m ? s * m - s : 0); };
      const drive = (i, hit) => { const l = w.querySelector(`[data-l="${i}"]`); if (!l) return; const c = document.createElement('i'); c.className = 'car' + (hit ? ' hit' : ''); c.innerHTML = CARS[keep.level === 'expert' && R() < .6 ? 3 : R() * 3 | 0]; const dur = hit ? 420 : 900 + R() * 900; l.append(c); c.animate([{ transform: 'translate(-50%,-150px)' }, { transform: `translate(-50%,${st.clientHeight + 160}px)` }], { duration: dur, easing: 'linear' }).onfinish = () => c.remove(); };
      const traffic = () => { clearTimeout(timer); if (!alive()) return; if (!FX.calm && !document.hidden) { const at = r ? r.n : -1, i = at + 1 + (R() * 7 | 0); if (i < lanes && !(busy && i === at + 1)) drive(i); } timer = setTimeout(traffic, 260 + R() * 420); };
      const jump = async i => { const h = $('#hen'); h.classList.remove('hop'); h.offsetWidth; h.classList.add('hop'); FX.hop(); put(i); await wait(330); };
      const start = (s, n = 0, m = 0) => { r = { s, n }; $('#hen').className = 'hen'; lock('#lv button,#stake,.amt button', true); hop.disabled = false; put(n - 1); net(m); btn.disabled = !n; btn.textContent = n ? `Cash out ${worth(s, m)}` : 'Cross a lane first'; };
      const stop = () => { r = null; lock('#lv button,#stake,.amt button', false); hop.disabled = true; btn.disabled = false; btn.textContent = 'Play'; w.querySelectorAll('.next').forEach(x => x.classList.remove('next')); };
      const step = async () => {
        if (!r || busy) return; busy = true; hop.disabled = btn.disabled = true; const i = r.n;
        try {
          const x = await eng().chickenGo(); if (!alive()) return;
          if (x.hit) { drive(i, true); FX.horn(); await jump(i); if (!alive()) return; const h = $('#hen'); h.classList.add('flat'); const dl = w.querySelector(`[data-l="${i}"]`); dl.classList.remove('here'); dl.classList.add('dead'); FX.crash(); FX.shake(st, true); FX.burst(34, h, 'feather'); FX.spark(h, '#ff4d6d', 30, 9); cheer(0); addHist(`${i} lanes`, false); net(0); stop(); return; }
          await jump(i); if (!alive()) return; r.n++; const l = w.querySelector(`[data-l="${i}"]`); l.classList.add('safe'); FX.gem(i + 1); FX.spark($('.hole', l), '#ffd34d', 18, 6); net(+x.mult);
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
    auto: 330, main: 'Drop ball',
    ctl: () => `<div class="f">Risk${seg('risk', RISK, keep.risk)}</div><label class="f" for="rows"><span class="row">Rows<b class="push num" id="rn">${keep.rows}</b></span><input id="rows" class="rng" type="range" min="8" max="16" value="${keep.rows}"></label><p class="soft small" id="pi"></p>`,
    stage: '<canvas></canvas><div class="hist"></div>',
    go(st, btn, alive) {
      const balls = [], lit = new Map(); let on = false, hit = -1, hitT = 0, sending = 0, M = [];
      const load = () => { M = Fair.board(keep.rows, keep.risk); $('#rn').textContent = keep.rows; const p = 2 / 2 ** keep.rows; $('#pi').textContent = `Pays ${Math.min(...M)}× to ${Math.max(...M).toLocaleString('en-US')}×. Top slot odds: 1 in ${Math.round(1 / p).toLocaleString('en-US')}.`; frame(); };
      const mix = i => { const k = Math.abs(i - keep.rows / 2) / (keep.rows / 2); return `hsl(${48 - k * 78} 100% ${58 - k * 4}%)`; }, lab = m => m >= 1000 ? m / 1000 + 'K' : String(m);
      const frame = () => {
        if (!alive()) return; const N = keep.rows, [g, w, h] = canvas(st), sp = Math.min((w - 16) / (N + 1.3), (h - 84) / (N + .9)), sy = Math.min(sp * 1.02, (h - 96) / N), x0 = w / 2, y0 = Math.max(34, (h - sy * N - 50) / 2), now = performance.now(), pr = Math.max(2.2, sp * .11), br = Math.max(5, sp * .25);
        for (let r = 0; r < N; r++) for (let c = 0; c < r + 3; c++) { const x = x0 + (c - (r + 2) / 2) * sp, y = y0 + r * sy, a = 1 - Math.min(1, (now - (lit.get(r * 40 + c) || -1e9)) / 420); if (a > 0) { g.fillStyle = `rgba(255,211,77,${a * .35})`; g.beginPath(); g.arc(x, y, pr + a * sp * .34, 0, 7); g.fill(); } g.fillStyle = a > 0 ? '#ffe79a' : '#fff'; g.beginPath(); g.arc(x, y, pr * (1 + a * .4), 0, 7); g.fill(); }
        const bh = Math.max(24, Math.min(36, sp * .8)); g.textAlign = 'center'; g.textBaseline = 'middle';
        M.forEach((m, i) => { const k = i === hit ? Math.max(0, 1 - (now - hitT) / 420) : 0, x = x0 + (i - N / 2) * sp, y = y0 + (N - .35) * sy + 8 + Math.sin(k * 3.14) * 11, c = mix(i); if (k) { g.shadowColor = c; g.shadowBlur = 30 * k; } g.fillStyle = c; g.beginPath(); g.roundRect(x - sp * .46, y, sp * .92, bh, 6); g.fill(); g.shadowBlur = 0; g.fillStyle = '#0005'; g.beginPath(); g.roundRect(x - sp * .46, y + bh - 4, sp * .92, 4, [0, 0, 6, 6]); g.fill(); g.fillStyle = '#23103f'; const t = lab(m); g.font = `800 ${Math.min(14, sp * .92 / Math.max(2.1, t.length * .64))}px Onest,sans-serif`; g.fillText(t, x, y + bh / 2 - 1); });
        g.textBaseline = 'alphabetic';
        for (const b of [...balls]) {
          const p = (now - b.t) / (FX.calm ? 18 : 130), k = Math.floor(p), f = p - k, pos = n => b.path.slice(0, n).reduce((a, d) => a + (d ? .5 : -.5), 0);
          if (k !== b.k) { b.k = k; if (k < N && k >= 0) { lit.set(k * 40 + Math.round(pos(k) + (k + 2) / 2), now); if (balls.length < 6) FX.tick(k * .5); } }
          if (k >= N) { balls.splice(balls.indexOf(b), 1); hit = b.r.slot; hitT = now; const m = M[b.r.slot], q = st.getBoundingClientRect(); FX.spark({ x: q.left + x0 + (b.r.slot - N / 2) * sp, y: q.top + y0 + N * sy }, mix(b.r.slot), m >= 3 ? 40 : 12, m >= 3 ? 9 : 4); finish(b.r, true); addHist(m + '×', m >= 1); continue; }
          const xx = q => x0 + (pos(Math.floor(q)) + (pos(Math.floor(q) + 1) - pos(Math.floor(q))) * (q % 1)) * sp, yy = q => { const f = q % 1; return y0 + (Math.floor(q) - .32 + f * f * 1.3 - f * .3) * sy - Math.sin(f * Math.PI) * sy * .2; };
          for (let i = 6; i--;) { const q = Math.max(0, p - i * .11); g.globalAlpha = (1 - i / 6) * .28; g.fillStyle = b.c; g.beginPath(); g.arc(xx(q), yy(q), br * (1 - i * .1), 0, 7); g.fill(); } g.globalAlpha = 1;
          const x = xx(p), y = yy(p); g.shadowColor = b.c; g.shadowBlur = 18; g.fillStyle = b.c; g.beginPath(); g.arc(x, y, br, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = '#fffc'; g.beginPath(); g.arc(x - br * .32, y - br * .35, br * .3, 0, 7); g.fill();
        }
        const free = !balls.length && !sending; $('#rows').disabled = !free; if (free === $('#risk button').disabled) lock('#risk button', !free);
        if (balls.length || now - hitT < 500) requestAnimationFrame(frame); else on = false;
      };
      load(); segOn('risk', v => { keep.risk = v; load(); }); $('#rows').oninput = e => { keep.rows = +e.target.value; FX.tick(keep.rows - 8); load(); }; const ro = new ResizeObserver(() => { if (!alive()) return ro.disconnect(); if (!on) frame(); }); ro.observe(st);
      return async () => { if (balls.length + sending > 24) return true; sending++; $('#rows').disabled = true; lock('#risk button', true); const r = await bet('plinko', { rows: keep.rows, risk: keep.risk }); sending--; if (!r) { if (alive()) frame(); return false; } if (!alive()) { eng().landed(r); return false; } balls.push({ r, path: r.path, t: performance.now(), k: -1, c: ['#ff3d8b', '#35c8ff', '#19f5a0', '#ffd34d', '#b98bff'][R() * 5 | 0] }); if (!on) { on = true; frame(); } return true; };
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
  html: id => { const G = games[id]; return `<div class="play g-${id}"><div class="ctl">${G.auto ? seg('mode', [['manual', 'Manual'], ['auto', 'Auto']], 'manual') : ''}<label class="f" for="stake"><span class="row">Bet amount<span class="push soft small" id="have"></span></span><span class="amt"><input id="stake" type="number" inputmode="decimal" min="0" step="any" value="${Store.usd() >= 5 ? 5 : 0}"><button type="button" data-m=".5" aria-label="Half">½</button><button type="button" data-m="2" aria-label="Double">2×</button><button type="button" data-free class="free">Free</button></span></label>${G.ctl()}${G.auto ? '<label class="f" for="nb" id="nbw" hidden>Number of bets<input id="nb" type="number" inputmode="numeric" min="1" max="500" value="10"></label>' : ''}<button id="gobet" class="btn go wide big1" type="button">${G.main}</button>${G.more || ''}</div><div class="stage">${G.stage}</div></div><div class="gbar"><a href="#fair">${icon('shield')}Fairness</a><span class="soft small push">${id === 'chicken' ? `House keeps ${+(CONFIG.chickenEdge * 100).toFixed(2)}%` : `House keeps about ${+(CONFIG.edge * 100).toFixed(2)}%`}. Bet $0 to play free.</span></div>`; },
  mount(id) {
    hist.length = 0; const G = games[id], st = $('.stage'), btn = $('#gobet'), alive = () => st.isConnected, act = G.go(st, btn, alive); G.running = false; let mode = 'manual';
    const label = () => { btn.textContent = mode === 'auto' ? (G.running ? 'Stop autobet' : 'Start autobet') : G.main; btn.classList.toggle('stop', G.running); };
    btn.onclick = async () => {
      if (mode !== 'auto') return act(); if (G.running) { G.running = false; label(); return; }
      G.running = true; label(); let n = Math.max(1, Math.min(500, Math.floor(+$('#nb').value) || 1)); lock('#mode button', true);
      while (G.running && n > 0 && alive()) { if (await act() === false) break; n--; if (alive()) $('#nb').value = Math.max(1, n); await wait(G.auto); }
      G.running = false; if (alive()) { label(); lock('#mode button', false); }
    };
    if (G.auto) segOn('mode', v => { mode = v; $('#nbw').hidden = v !== 'auto'; label(); });
    const have = () => { const h = $('#have'); if (h) h.textContent = Store.user ? usd(Store.usd()) : 'Free play'; }; have(); this.have = have;
    $('.amt').addEventListener('click', e => { const m = e.target.dataset.m; if ('free' in e.target.dataset) { $('#stake').value = 0; FX.tap(); } if (m) { $('#stake').value = Math.round(stake() * m * 100) / 100; FX.tap(); } });
  },
  have() { },
};
}
