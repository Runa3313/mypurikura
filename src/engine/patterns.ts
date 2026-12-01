import { type Ctx, type Rng, mk, ctx2d, mulberry32, sparkle, heartPath, holoGradient } from './util';

/** Layered rose: outer petals, then a spiral of cupped petals toward the centre. */
export function rose(x: Ctx, cx: number, cy: number, r: number, rng: Rng, tone: 'pink' | 'hot' | 'baby' = 'pink') {
  const pal = {
    pink: ['#ff8fc0', '#ff5fa2', '#c2185b', '#7a0a3a'],
    hot: ['#ff6fb0', '#ff2e93', '#b3005e', '#5c0030'],
    baby: ['#ffe0ee', '#ffc6e0', '#f58fbd', '#c45a8a'],
  }[tone];
  x.save(); x.translate(cx, cy); x.rotate(rng() * Math.PI * 2);
  // leaves
  x.fillStyle = '#2f6b3f';
  for (const a of [0.5, 2.3, 4.1]) {
    if (rng() < 0.35) continue;
    x.save(); x.rotate(a); x.beginPath(); x.ellipse(r * 1.05, 0, r * 0.55, r * 0.24, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = r * 0.03; x.beginPath(); x.moveTo(r * 0.55, 0); x.lineTo(r * 1.5, 0); x.stroke(); x.restore();
  }
  // outer petals
  for (let k = 0; k < 6; k++) {
    x.save(); x.rotate((k / 6) * Math.PI * 2 + rng() * 0.3);
    const g = x.createRadialGradient(0, -r * 0.35, r * 0.1, 0, -r * 0.4, r * 0.7);
    g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
    x.fillStyle = g; x.beginPath(); x.ellipse(0, -r * 0.45, r * 0.55, r * 0.5, 0, 0, Math.PI * 2); x.fill(); x.restore();
  }
  // core
  const cg = x.createRadialGradient(0, 0, 0, 0, 0, r * 0.75);
  cg.addColorStop(0, pal[3]); cg.addColorStop(0.6, pal[2]); cg.addColorStop(1, pal[1]);
  x.fillStyle = cg; x.beginPath(); x.arc(0, 0, r * 0.72, 0, Math.PI * 2); x.fill();
  // spiral petal edges
  x.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const q = r * (0.68 - k * 0.09); const a0 = k * 1.7 + rng() * 0.4;
    x.strokeStyle = k % 2 ? pal[0] : 'rgba(255,255,255,.55)'; x.lineWidth = r * (0.07 - k * 0.006);
    x.beginPath(); x.arc(0, 0, Math.max(q, r * 0.04), a0, a0 + Math.PI * (1.1 + rng() * 0.3)); x.stroke();
  }
  x.restore();
}

export function leopardSpot(x: Ctx, cx: number, cy: number, r: number, rng: Rng, inner: string, ring: string) {
  x.save(); x.translate(cx, cy); x.rotate(rng() * Math.PI * 2); x.scale(1, 0.65 + rng() * 0.45);
  x.fillStyle = inner; x.beginPath(); x.arc(0, 0, r * 0.7, 0, Math.PI * 2); x.fill();
  x.strokeStyle = ring; x.lineWidth = r * 0.36; x.lineCap = 'round';
  const n = 3 + Math.floor(rng() * 2); let a = rng() * Math.PI * 2;
  for (let k = 0; k < n; k++) { const len = ((Math.PI * 2) / n) * (0.5 + rng() * 0.32); x.beginPath(); x.arc(0, 0, r, a, a + len); x.stroke(); a += (Math.PI * 2) / n; }
  x.restore();
}

const tileCache = new Map<string, HTMLCanvasElement>();
function tile(key: string, w: number, h: number, draw: (x: Ctx) => void) {
  let c = tileCache.get(key);
  if (!c) { c = mk(w, h); draw(ctx2d(c)); tileCache.set(key, c); }
  return c;
}

export function leopardTile(base = '#ffb0d5', inner = '#ff5fa8', ring = '#1c0d14') {
  return tile(`leo${base}${inner}${ring}`, 240, 240, (x) => {
    const rng = mulberry32(42); x.fillStyle = base; x.fillRect(0, 0, 240, 240);
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
      const cx = gx * 60 + 30 + (rng() - 0.5) * 26, cy = gy * 60 + 30 + (rng() - 0.5) * 26, r = 13 + rng() * 9;
      for (const [ox, oy] of [[0, 0], [240, 0], [-240, 0], [0, 240], [0, -240]]) leopardSpot(x, cx + ox, cy + oy, r, mulberry32(gx * 7 + gy * 13 + 1), inner, ring);
    }
  });
}
export function ginghamTile(c1 = '#ffc6e0', c2 = 'rgba(255,255,255,.55)', size = 28) {
  return tile(`ging${c1}${size}`, size * 2, size * 2, (x) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, size * 2, size * 2);
    x.fillStyle = c1; x.globalAlpha = 0.6; x.fillRect(0, 0, size, size * 2); x.fillRect(0, 0, size * 2, size);
    x.globalAlpha = 0.6; x.fillRect(0, 0, size, size); x.globalAlpha = 1;
    x.fillStyle = c2; x.fillRect(size * 1.45, 0, 2, size * 2); x.fillRect(0, size * 1.45, size * 2, 2);
  });
}
export function stripeTile(a = '#ff2e93', b = '#ffffff', w = 16) {
  return tile(`stripe${a}${b}${w}`, w * 2, w * 2, (x) => {
    x.fillStyle = b; x.fillRect(0, 0, w * 2, w * 2); x.fillStyle = a;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(0, w); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(w * 2, 0); x.lineTo(w * 2, w); x.lineTo(w, w * 2); x.lineTo(0, w * 2); x.closePath(); x.fill();
  });
}

export function glitter(x: Ctx, W: number, H: number, rng: Rng, n: number, colors: string[], maxR = 2.2) {
  for (let i = 0; i < n; i++) {
    x.fillStyle = colors[Math.floor(rng() * colors.length)];
    x.globalAlpha = 0.35 + rng() * 0.65;
    const r = 0.5 + rng() * maxR; x.beginPath(); x.arc(rng() * W, rng() * H, r, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
}

export function cloud(x: Ctx, cx: number, cy: number, s: number, fill = '#fff') {
  x.fillStyle = fill; x.beginPath();
  for (const [ox, oy, r] of [[-0.45, 0.1, 0.32], [-0.15, -0.12, 0.42], [0.25, -0.05, 0.36], [0.5, 0.15, 0.26], [0, 0.2, 0.34]] as const) {
    x.moveTo(cx + ox * s + r * s, cy + oy * s); x.arc(cx + ox * s, cy + oy * s, r * s, 0, Math.PI * 2);
  }
  x.fill();
}

/* ----- full sheet backgrounds ----- */
export function bgRoseNoir(x: Ctx, W: number, H: number, rng: Rng, u = 1) {
  x.fillStyle = '#141014'; x.fillRect(0, 0, W, H);
  // faint diagonal pink pinstripes like the Baby Metal sheet
  x.save(); x.globalAlpha = 0.08; x.strokeStyle = '#ff2e93'; x.lineWidth = 3 * u;
  for (let d = -H; d < W; d += 40 * u) { x.beginPath(); x.moveTo(d, 0); x.lineTo(d + H, H); x.stroke(); }
  x.restore();
  const sp = 170 * u;
  for (let yy = -sp / 2, row = 0; yy < H + sp; yy += sp * 0.82, row++)
    for (let xx = -sp / 2 + (row % 2) * sp * 0.5; xx < W + sp; xx += sp)
      rose(x, xx + (rng() - 0.5) * sp * 0.35, yy + (rng() - 0.5) * sp * 0.35, (44 + rng() * 22) * u, rng, rng() < 0.3 ? 'hot' : 'pink');
  glitter(x, W, H, rng, Math.round((W * H) / (2500 * u * u)), ['#ffffff', '#e8e8f5', '#ffc6e0'], 2 * u);
  for (let i = 0; i < (W * H) / (60000 * u * u); i++) sparkle(x, rng() * W, rng() * H, (6 + rng() * 10) * u, '#ffffff');
}
export function bgAngel(x: Ctx, W: number, H: number, rng: Rng, u = 1) {
  const p = x.createPattern(ginghamTile('#ffb3d6', 'rgba(255,255,255,.7)', 34 * u > 10 ? Math.round(34 * u) : 10), 'repeat')!;
  x.fillStyle = p; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,240,248,.35)'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < (W * H) / (160000 * u * u); i++) {
    x.save(); x.shadowColor = 'rgba(255,120,180,.35)'; x.shadowBlur = 10 * u; cloud(x, rng() * W, rng() * H, (90 + rng() * 70) * u); x.restore();
  }
  for (let i = 0; i < (W * H) / (26000 * u * u); i++) {
    const c = rng() < 0.5 ? '#ffffff' : '#ff8cc6';
    if (rng() < 0.5) sparkle(x, rng() * W, rng() * H, (6 + rng() * 9) * u, c);
    else { heartPath(x, rng() * W, rng() * H, (12 + rng() * 14) * u); x.fillStyle = c; x.fill(); }
  }
  glitter(x, W, H, rng, Math.round((W * H) / (5000 * u * u)), ['#ffffff', '#ffd6ea'], 1.6 * u);
}
export function bgHolo(x: Ctx, W: number, H: number, rng: Rng, u = 1) {
  x.fillStyle = holoGradient(x, 0, 0, W, H, ['#d9dcff', '#ffc2ec', '#c9fff4', '#fff1b8', '#e3c7ff', '#ffc2ec', '#c6e4ff']); x.fillRect(0, 0, W, H);
  x.save(); x.globalCompositeOperation = 'soft-light';
  x.fillStyle = holoGradient(x, W, 0, 0, H, ['#ff3cc7', '#7d5cff', '#3cf0ff', '#ff3cc7']); x.fillRect(0, 0, W, H); x.restore();
  // Y2K grid
  x.save(); x.globalAlpha = 0.16; x.strokeStyle = '#ffffff'; x.lineWidth = 2 * u;
  for (let g = 0; g < W; g += 80 * u) { x.beginPath(); x.moveTo(g, 0); x.lineTo(g, H); x.stroke(); }
  for (let g = 0; g < H; g += 80 * u) { x.beginPath(); x.moveTo(0, g); x.lineTo(W, g); x.stroke(); }
  x.restore();
  glitter(x, W, H, rng, Math.round((W * H) / (1400 * u * u)), ['#ffffff', '#fff6c9', '#e8d4ff', '#ffd1f3'], 2.4 * u);
  for (let i = 0; i < (W * H) / (30000 * u * u); i++) sparkle(x, rng() * W, rng() * H, (6 + rng() * 18) * u, '#ffffff');
}
