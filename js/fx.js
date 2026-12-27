// Sound, sparks, fireworks, shake and motion helpers.
{
const media = matchMedia('(prefers-reduced-motion: reduce)');
const get = k => { try { return localStorage.getItem(k) } catch { return null } }, put = (k, v) => { try { localStorage.setItem(k, v) } catch { } };
let ctx, calm = get('casino-calm') === '1', mute = get('casino-mute') === '1', bits = [], run = false, W = 0, H = 0;
const cv = document.getElementById('fx'), g = cv.getContext('2d'), COL = ['#ff3d8b', '#19f5a0', '#8d5bff', '#35c8ff', '#ffd34d', '#ff7a3c', '#fff'];
const tone = (f, t = 0, d = .12, type = 'triangle', v = .06, to) => {
  if (mute) return;
  try { ctx ||= new AudioContext(); ctx.resume(); const o = ctx.createOscillator(), a = ctx.createGain(), s = ctx.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d); a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(a).connect(ctx.destination); o.start(s); o.stop(s + d); } catch { }
};
const noise = (d = .3, v = .08, f = 900, t = 0) => { if (mute) return; try { ctx ||= new AudioContext(); const n = ctx.sampleRate * d, b = ctx.createBuffer(1, n, ctx.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ctx.createBufferSource(), a = ctx.createGain(), l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f; a.gain.value = v; s.buffer = b; s.connect(l).connect(a).connect(ctx.destination); s.start(ctx.currentTime + t); } catch { } };
const R = Math.random, start = () => { if (cv.width !== innerWidth || cv.height !== innerHeight) { W = cv.width = innerWidth; H = cv.height = innerHeight; } if (!run) { run = true; requestAnimationFrame(draw); } };
const draw = () => {
  g.clearRect(0, 0, W, H); const next = [];
  for (const b of bits) {
    if (b.wait-- > 0) { next.push(b); continue; }
    b.vy += b.g; b.vx *= b.f; b.vy *= b.f; b.x += b.vx; b.y += b.vy; b.life -= 1;
    if (b.up && b.vy > -1.2) { pop(b.x, b.y, b.c, next); continue; }
    if (b.life <= 0 || b.y > H + 40) continue; next.push(b);
    if (b.k === 'spark') { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, b.life / 22); g.strokeStyle = b.c; g.lineWidth = b.r; g.lineCap = 'round'; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 2.6, b.y - b.vy * 2.6); g.stroke(); }
    else { g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, b.life / 15); b.a += b.s; g.save(); g.translate(b.x, b.y); g.rotate(b.a * .4); g.scale(Math.cos(b.a), 1); g.fillStyle = b.c; if (b.k === 'coin') { g.beginPath(); g.arc(0, 0, b.r, 0, 7); g.fill(); g.fillStyle = '#e59a14'; g.beginPath(); g.arc(0, 0, b.r * .66, 0, 7); g.fill(); g.fillStyle = '#ffe9a8'; g.fillRect(-b.r * .12, -b.r * .4, b.r * .24, b.r * .8); } else if (b.k === 'feather') { g.beginPath(); g.ellipse(0, 0, b.r, b.r * .35, 0, 0, 7); g.fill(); } else g.fillRect(-b.r / 2, -b.r / 3, b.r, b.r * .6); g.restore(); }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; bits = next.length > 1500 ? next.slice(-1500) : next;
  if (bits.length) requestAnimationFrame(draw); else { run = false; g.clearRect(0, 0, W, H); }
};
const pop = (x, y, c, to = bits) => { const n = 46, c2 = COL[R() * COL.length | 0]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * .1, v = 3 + R() * 6; to.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .07, f: .965, r: 2.2, c: i % 3 ? c : c2, life: 42 + R() * 24 }); } noise(.45, .05, 1400); tone(180, 0, .3, 'sine', .05, 50); };
const at = el => { if (el && 'x' in el && !el.getBoundingClientRect) return el; const r = el?.getBoundingClientRect?.(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width } : { x: innerWidth / 2, y: innerHeight * .45, w: 300 }; };
window.FX = {
  get calm() { return calm || media.matches; }, get mute() { return mute; },
  setCalm(v) { calm = v; put('casino-calm', v ? '1' : '0'); document.documentElement.classList.toggle('calm', v); },
  setMute(v) { mute = v; put('casino-mute', v ? '1' : '0'); },
  tick: (p = 0) => tone(820 + p * 40, 0, .045, 'square', .02), tap: () => tone(420, 0, .07),
  peg: v => tone(900 + v * 160 + R() * 120, 0, .05, 'sine', .022),
  gem: n => { const f = 520 * 2 ** (Math.min(n, 20) / 9); tone(f, 0, .16); tone(f * 1.5, .06, .22, 'sine', .05); }, hop: () => tone(300, 0, .13, 'sine', .07, 620),
  horn: () => { tone(370, 0, .3, 'sawtooth', .05); tone(466, 0, .3, 'sawtooth', .05); }, crash: () => { noise(.6, .2, 700); tone(130, 0, .5, 'sawtooth', .07, 40); },
  win: big => [523, 659, 784, 1047, ...(big ? [1319, 1568, 2093] : [])].forEach((f, i) => { tone(f, i * .075, .26); tone(f / 2, i * .075, .26, 'sine', .04); }),
  lose: () => tone(210, 0, .28, 'sine', .06, 90),
  rip: () => { noise(.5, .16, 3800); for (let i = 0; i < 9; i++) tone(300 + R() * 1400, i * .025, .05, 'sawtooth', .015); },
  spark(el, c = '#ffd34d', n = 26, v = 7) { if (this.calm) return; const p = at(el); for (let i = 0; i < n; i++) { const a = R() * 6.283, s = v * (.35 + R()); bits.push({ k: 'spark', x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: .12, f: .95, r: 2.4, c: i % 4 ? c : '#fff', life: 24 + R() * 20 }); } start(); },
  burst(n = 60, el, kind) { if (this.calm) return; const p = at(el); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (R() - .5) * 2.4, v = 7 + R() * 13; bits.push({ k: kind || (i % 2 ? 'coin' : 'bit'), x: p.x + (R() - .5) * p.w * .3, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: kind === 'feather' ? .1 : .36, f: kind === 'feather' ? .94 : .99, a: R() * 6, s: .1 + R() * .2, r: 6 + R() * 7, c: kind === 'feather' ? '#fff' : i % 2 ? '#ffd34d' : COL[R() * COL.length | 0], life: 130 }); } start(); },
  fireworks(n = 6, c) { if (this.calm) return; for (let i = 0; i < n; i++) bits.push({ k: 'spark', up: 1, x: innerWidth * (.12 + R() * .76), y: innerHeight, vx: (R() - .5) * 2, vy: -Math.sqrt(2 * .2 * innerHeight * (.5 + R() * .35)) - 1, g: .2, f: 1, r: 3, c: c && i % 2 ? c : COL[R() * COL.length | 0], life: 200, wait: i * 11 }); start(); },
  shake(el, hard) { if (this.calm || !el) return; el.animate([{ transform: 'none' }, ...Array.from({ length: 7 }, (_, i) => ({ transform: `translate(${(R() - .5) * (hard ? 22 : 10)}px,${(R() - .5) * (hard ? 18 : 8)}px) rotate(${(R() - .5) * (hard ? 1.6 : .5)}deg)` })), { transform: 'none' }], { duration: hard ? 480 : 280 }); },
};
document.documentElement.classList.toggle('calm', calm);
}
