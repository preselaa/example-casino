// Sound, confetti and motion helpers.
{
const media = matchMedia('(prefers-reduced-motion: reduce)');
const get = k => { try { return localStorage.getItem(k) } catch { return null } }, put = (k, v) => { try { localStorage.setItem(k, v) } catch { } };
let ctx, calm = get('casino-calm') === '1', mute = get('casino-mute') === '1', bits = [], run = false;
const cv = document.getElementById('fx'), g = cv.getContext('2d');
const tone = (f, t = 0, d = .12, type = 'triangle', v = .06) => {
  if (mute) return;
  try { ctx ||= new AudioContext(); ctx.resume(); const o = ctx.createOscillator(), a = ctx.createGain(), s = ctx.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(a).connect(ctx.destination); o.start(s); o.stop(s + d); } catch { }
};
const draw = () => {
  g.clearRect(0, 0, cv.width, cv.height);
  bits = bits.filter(b => b.y < cv.height + 40 && b.life-- > 0);
  for (const b of bits) {
    b.vy += .32; b.vx *= .99; b.x += b.vx; b.y += b.vy; b.a += b.s;
    g.save(); g.translate(b.x, b.y); g.scale(Math.cos(b.a), 1);
    g.fillStyle = b.c;
    if (b.coin) { g.beginPath(); g.arc(0, 0, b.r, 0, 7); g.fill(); g.fillStyle = '#e59a14'; g.beginPath(); g.arc(0, 0, b.r * .62, 0, 7); g.fill(); } else { g.rotate(b.a * .6); g.fillRect(-b.r / 2, -b.r / 3, b.r, b.r * .6); }
    g.restore();
  }
  if (bits.length) requestAnimationFrame(draw); else run = false;
};
window.FX = {
  get calm() { return calm || media.matches; }, get mute() { return mute; },
  setCalm(v) { calm = v; put('casino-calm', v ? '1' : '0'); document.documentElement.classList.toggle('calm', v); },
  setMute(v) { mute = v; put('casino-mute', v ? '1' : '0'); },
  tick: () => tone(900, 0, .04, 'square', .02), tap: () => tone(420, 0, .07),
  win: (big) => [523, 659, 784, 1047, ...(big ? [1319, 1568] : [])].forEach((f, i) => tone(f, i * .08, .22)),
  lose: () => { tone(220, 0, .18, 'sawtooth', .03); tone(150, .1, .25, 'sawtooth', .03); },
  rip: () => { for (let i = 0; i < 9; i++) tone(300 + Math.random() * 1400, i * .025, .05, 'sawtooth', .02); },
  burst(n = 60, el) {
    if (this.calm) return;
    cv.width = innerWidth; cv.height = innerHeight;
    const r = el?.getBoundingClientRect(), x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight * .45;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 6 + Math.random() * 12; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 6, s: .1 + Math.random() * .2, r: 7 + Math.random() * 7, coin: i % 2, c: i % 2 ? '#ffc83d' : ['#ff3d8b', '#12d98a', '#7b46ff', '#35c8ff', '#fff'][i % 5], life: 200 }); }
    if (!run) { run = true; requestAnimationFrame(draw); }
  },
};
document.documentElement.classList.toggle('calm', calm);
}
