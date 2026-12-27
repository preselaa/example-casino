// Plinko ball physics. The server decides the path (left or right at every row). This works out a real fall that follows it:
// gravity, round pegs, a bouncy ball and a little randomness in every bounce. One unit is the distance between two pegs.
(() => {
  const G = 34, STEP = 1 / 300, KEEP = 3, BALL = .25, PEG = .11, HIT = BALL + PEG, SPEED = 1.3, R = Math.random;
  // Runs from one row to the next. Returns null if the ball didn't come out on the side it has to.
  const fall = (s, row, rows, want, kick, pull, last) => {
    let { x, y, vx, vy, t } = s, n = 0, first = true; const pts = [], hits = [], goal = last ? rows - .1 : row + .5;
    while (y < goal) {
      if (++n > 270) return null; vx += (want - x) * pull * STEP; vy += G * STEP; x += vx * STEP; y += vy * STEP; t++;
      for (let r = Math.max(0, Math.round(y) - 1); r <= Math.min(rows - 1, Math.round(y) + 1); r++) {
        const off = (r + 2) / 2, c = Math.round(x + off); if (c < 0 || c > r + 2) continue; const dx = x - (c - off), dy = y - r, d = Math.hypot(dx, dy); if (d >= HIT || !d) continue;
        const nx = dx / d, ny = dy / d, v = vx * nx + vy * ny; x += nx * (HIT - d); y += ny * (HIT - d); if (v >= 0) continue;
        const e = .28 + R() * .24, j = (1 + e) * v; vx -= j * nx; vy -= j * ny; vx *= .97; if (first && r === row) { vx += Math.sign(want - x) * R() * kick; first = false; }
        if (v < -1.2) hits.push({ t, r, c, v: -v });
      }
      if (t % KEEP === 0) pts.push(x, y);
    }
    return Math.abs(x - want) < (last ? .34 : .5) ? { x, y, vx, vy, t, pts, hits } : null;
  };
  window.PlinkoPhysics = {
    BALL, PEG, dt: STEP * KEEP / SPEED,
    make(path) {
      const rows = path.length, seg = [], want = []; let pos = 0, k = 0, work = 0; for (const d of path) want.push(pos += d ? .5 : -.5);
      const first = { x: (R() - .5) * .3, y: -1.7, vx: (R() - .5) * .8, vy: 0, t: 0 };
      while (k < rows) {
        const s = k ? seg[k - 1] : first; let n = null; for (let i = 0; i < 14 && !n; i++) n = fall(s, k, rows, want[k], 1.2 + i * .15, work > 12 ? 60 : 9, k === rows - 1);
        if (n) { seg[k] = n; k++; } else { work++; k = Math.max(0, k - 1 - (work % 3)); if (work > 400) return null; } // stuck: go back a row or two and bounce differently
      }
      const pts = [first.x, first.y], hits = [], s = seg[rows - 1]; for (const g of seg.slice(0, rows)) { for (const v of g.pts) pts.push(v); hits.push(...g.hits); }
      pts.push(s.x, s.y); return { pts: new Float32Array(pts), hits: hits.map(h => ({ ...h, t: h.t * STEP / SPEED })), end: s.t * STEP / SPEED };
    },
    at(b, t) { const i = Math.max(0, t * SPEED / (STEP * KEEP)), k = Math.min(i | 0, b.pts.length / 2 - 2), u = Math.min(1, i - k), p = b.pts; return [p[k * 2] + (p[k * 2 + 2] - p[k * 2]) * u, p[k * 2 + 1] + (p[k * 2 + 3] - p[k * 2 + 1]) * u]; },
  };
})();
