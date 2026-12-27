// Four example games. Each one: take the bet with Store.placeBet, animate, then Store.settle.
{
const $ = (s, r = document) => r.querySelector(s), usd = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wait = ms => new Promise(r => setTimeout(r, FX.calm ? Math.min(ms, 60) : ms));
const betBox = `<label class="f" for="stake"><span class="row">Bet amount<span class="push soft small" id="have"></span></span><span class="amt"><input id="stake" type="number" inputmode="decimal" min="0.1" step="0.1" value="5"><button type="button" data-m=".5" aria-label="Half">½</button><button type="button" data-m="2" aria-label="Double">2×</button></span></label>`;
const canvas = st => { const c = $('canvas', st), g = c.getContext('2d'), d = Math.min(2, devicePixelRatio || 1); const r = st.getBoundingClientRect(); c.width = r.width * d; c.height = r.height * d; g.setTransform(d, 0, 0, d, 0, 0); return [g, r.width, r.height]; };
const stake = () => +$('#stake').value;
const bet = async (id, n) => { if (!Store.user) { App.auth('signup'); return null; } try { const b = await Store.placeBet(id, stake(), n); if (b.unlocked) { App.toast(`Bonus unlocked: ${usd(b.unlocked)}`); FX.burst(100); } return b; } catch (e) { App.toast(e.message); return null; } };
const finish = (b, s, m) => { Store.settle(b.id, s * m); if (m > 1) { FX.win(m >= 5); FX.burst(Math.min(140, 24 + m * 8), $('.stage')); } else FX.lose(); };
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
      const cash = m => { if (!live || live.out) return; live.out = m; finish(live.b, live.s, m); btn.disabled = true; btn.textContent = `Cashed out ${usd(live.s * m)}`; };
      return async () => {
        if (live) return cash(live.m);
        const s = stake(), auto = Math.max(1.01, +$('#auto').value || Infinity); btn.disabled = true;
        const b = await bet('crash', 1); btn.disabled = false; if (!b || !alive()) return;
        const end = Fair.crash(b.floats[0]); live = { b, s, m: 1 }; const t0 = performance.now();
        const step = t => {
          if (!alive()) return;
          let m = Math.min(end, Math.exp(Math.max(0, t - t0) / 1000 * .16)); live.m = Math.floor(m * 100) / 100;
          if (!live.out && auto <= end && m >= auto) cash(auto);
          if (m >= end) {
            paint(end, 'bust'); show(end, live.out ? `You cashed out at ${live.out.toFixed(2)}×` : 'Crashed', live.out ? 'good' : 'bad');
            if (!live.out) finish(b, s, 0); addHist(end.toFixed(2) + '×', end >= 2); live = null; btn.disabled = false; btn.textContent = 'Place bet'; return;
          }
          paint(m); show(m, live.out ? `Cashed out at ${live.out.toFixed(2)}×` : 'Flying', live.out ? 'good' : '');
          if (!live.out) btn.textContent = `Cash out ${usd(s * live.m)}`;
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
    },
  },
  plinko: {
    ctl: '<p class="soft small">12 rows. Edge slots pay up to 33×. You can drop several balls at once.</p>',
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
          if (k >= 12) { balls.splice(balls.indexOf(b), 1); hit = b.slot; hitT = now; finish(b.b, b.s, M[b.slot]); addHist(M[b.slot] + '×', M[b.slot] >= 1); continue; }
          const pos = n => b.path.slice(0, n).reduce((a, d) => a + (d ? .5 : -.5), 0), x = x0 + (pos(k) + (pos(k + 1) - pos(k)) * f) * sp, y = y0 + (k - .35 + f * f * 1.35 - f * .35) * sp - Math.sin(f * Math.PI) * sp * .18;
          g.fillStyle = '#0006'; g.beginPath(); g.arc(x + 2, y + 4, sp * .25, 0, 7); g.fill(); g.fillStyle = '#ff3d8b'; g.beginPath(); g.arc(x, y, sp * .25, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - sp * .08, y - sp * .08, sp * .07, 0, 7); g.fill();
        }
        if (balls.length || now - hitT < 400) requestAnimationFrame(frame); else on = false;
      };
      frame();
      return async () => { if (balls.length > 11) return; const s = stake(), b = await bet('plinko', 12); if (!b || !alive()) return; const path = Fair.plinko(b.floats); balls.push({ b, s, path, slot: path.reduce((a, c) => a + c, 0), t: performance.now(), k: -1 }); if (!on) { on = true; frame(); } };
    },
  },
  mines: {
    ctl: `<label class="f" for="mc">Mines<select id="mc">${[1, 3, 5, 8, 12, 18, 24].map(n => `<option${n === 3 ? ' selected' : ''}>${n}</option>`).join('')}</select></label><p id="mi" class="soft small">Find gems to raise the payout. Hit a mine and the bet is gone.</p>`,
    stage: `<div class="mines">${Array.from({ length: 25 }, (_, i) => `<button type="button" data-c="${i}" disabled aria-label="Tile ${i + 1}"></button>`).join('')}</div>`,
    go(st, btn, alive) {
      let r = null; const cells = [...st.querySelectorAll('[data-c]')];
      const end = (m, boom) => { cells.forEach((c, i) => { c.disabled = true; if (!c.classList.contains('open')) { c.innerHTML = r.mines.includes(i) ? MINE : GEM; c.classList.add('dim'); } }); finish(r.b, r.s, m); $('#mi').textContent = boom ? 'Boom. That tile was a mine.' : `You won ${usd(r.s * m)} at ${m.toFixed(2)}×.`; r = null; btn.textContent = 'Place bet'; btn.disabled = false; $('#mc').disabled = false; };
      st.addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (!c || !r || c.classList.contains('open')) return; const i = +c.dataset.c; c.classList.add('open'); c.disabled = true; if (r.mines.includes(i)) { c.innerHTML = MINE; return end(0, 1); } c.innerHTML = GEM; r.n++; FX.tap(); const m = Fair.minesMult(r.mines.length, r.n), left = 25 - r.mines.length - r.n; if (!left) return end(m); btn.disabled = false; btn.textContent = `Cash out ${usd(r.s * m)}`; $('#mi').textContent = `${m.toFixed(2)}× now. Next gem pays ${Fair.minesMult(r.mines.length, r.n + 1).toFixed(2)}×.`; });
      return async () => { if (r) return r.n && end(Fair.minesMult(r.mines.length, r.n)); const s = stake(), n = +$('#mc').value; btn.disabled = true; const b = await bet('mines', n); if (!b || !alive()) { btn.disabled = false; return; } r = { b, s, n: 0, mines: Fair.mines(b.floats, n) }; cells.forEach(c => { c.className = ''; c.innerHTML = ''; c.disabled = false; }); $('#mc').disabled = true; btn.textContent = 'Pick a tile'; };
    },
  },
  dice: {
    ctl: '<p class="soft small">Drag the slider. You win when the roll lands in the green.</p>',
    stage: `<div class="hist"></div><div class="dice"><div class="big" id="roll">50.00</div><div class="track" style="--t:50%"><span class="mark num" style="left:50%">50.00</span><input id="tg" type="range" min="2" max="97" value="50" aria-label="Roll over"></div><div class="facts"><div>Roll over<b id="d1"></b></div><div>Pays<b id="d2"></b></div><div>Win chance<b id="d3"></b></div></div></div>`,
    go(st, btn, alive) {
      const tg = $('#tg'), mult = () => Math.floor(9900 / (100 - tg.value)) / 100, up = () => { $('.track').style.setProperty('--t', tg.value + '%'); $('#d1').textContent = tg.value; $('#d2').textContent = mult().toFixed(2) + '×'; $('#d3').textContent = 100 - tg.value + '%'; }; tg.oninput = up; up();
      return async () => { const s = stake(), t = +tg.value, m = mult(); btn.disabled = true; const b = await bet('dice', 1); if (b && alive()) { const v = Fair.dice(b.floats[0]), ok = v > t; $('.mark').style.left = v + '%'; $('.mark').textContent = v.toFixed(2); for (let i = 0; i < 8 && alive(); i++) { $('#roll').textContent = (Math.random() * 100).toFixed(2); FX.tick(); await wait(50); } if (alive()) { $('#roll').textContent = v.toFixed(2); $('#roll').className = 'big ' + (ok ? 'good' : 'bad'); addHist(v.toFixed(2), ok); } finish(b, s, ok ? m : 0); } btn.disabled = false; };
    },
  },
};
window.Games = {
  html: id => `<div class="play"><div class="ctl">${betBox}${games[id].ctl}<button id="gobet" class="btn go wide" type="button">${id === 'plinko' ? 'Drop ball' : id === 'dice' ? 'Roll' : 'Place bet'}</button><p class="soft small">Play money. Each game keeps a 1% edge${id === 'crash' ? ' and can crash instantly' : ''}.</p></div><div class="stage">${games[id].stage}</div></div>`,
  mount(id) {
    hist.length = 0; const st = $('.stage'), btn = $('#gobet'), alive = () => st.isConnected, act = games[id].go(st, btn, alive);
    btn.onclick = act; const have = () => { const h = $('#have'); if (h) h.textContent = Store.user ? usd(Store.usd()) : ''; }; have(); this.have = have;
    $('.amt').addEventListener('click', e => { const m = e.target.dataset.m; if (m) { $('#stake').value = Math.max(.1, Math.round(stake() * m * 100) / 100); FX.tap(); } });
  },
  have() { },
};
}
