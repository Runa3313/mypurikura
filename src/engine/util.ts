// Small drawing + math helpers shared by the whole engine.
export type Ctx = CanvasRenderingContext2D;
export type Rng = () => number;

export function mulberry32(a: number): Rng {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = <T,>(arr: readonly T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)];
export const jit = (rng: Rng, amt: number) => (rng() - 0.5) * 2 * amt;
export function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const deg = (d: number) => (d * Math.PI) / 180;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function mk(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
export const ctx2d = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: false }) as Ctx;

export function rr(x: Ctx, X: number, Y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
}

/** Parametric heart polyline, fits a box w×h centred on 0,0. */
export function heartPoints(w: number, h: number, n = 120): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    pts.push([(hx / 34) * w, ((hy + 2.5) / 31) * h]);
  }
  return pts;
}
export function polyPath(x: Ctx, pts: [number, number][], close = true) {
  x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); if (close) x.closePath();
}
export function heartPath(x: Ctx, cx: number, cy: number, w: number, h = w * 0.9) {
  const p = heartPoints(w, h, 90).map(([a, b]) => [a + cx, b + cy] as [number, number]);
  polyPath(x, p);
}

export function sparkle(x: Ctx, cx: number, cy: number, s: number, color: string, glow = true) {
  x.save(); x.translate(cx, cy); x.fillStyle = color;
  if (glow) { x.shadowColor = color; x.shadowBlur = s * 0.9; }
  x.beginPath(); x.moveTo(0, -s);
  x.quadraticCurveTo(s * 0.12, -s * 0.12, s, 0); x.quadraticCurveTo(s * 0.12, s * 0.12, 0, s);
  x.quadraticCurveTo(-s * 0.12, s * 0.12, -s, 0); x.quadraticCurveTo(-s * 0.12, -s * 0.12, 0, -s);
  x.fill(); x.restore();
}
export function gem(x: Ctx, cx: number, cy: number, r: number, tint: string) {
  const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, tint); g.addColorStop(1, 'rgba(40,0,20,0.75)');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.95)'; x.beginPath(); x.arc(cx - r * 0.35, cy - r * 0.38, r * 0.22, 0, Math.PI * 2); x.fill();
}
export function pearl(x: Ctx, cx: number, cy: number, r: number, tint = '#ffe4f1') {
  const g = x.createRadialGradient(cx - r * 0.4, cy - r * 0.4, r * 0.05, cx, cy, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, tint); g.addColorStop(1, '#d9a9c4');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
}

/** Sample points evenly along a closed polyline. */
export function resample(pts: [number, number][], spacing: number): [number, number][] {
  const out: [number, number][] = []; let carry = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bx - ax, by - ay); let d = carry;
    while (d < len) { const t = d / len; out.push([ax + (bx - ax) * t, ay + (by - ay) * t]); d += spacing; }
    carry = d - len;
  }
  return out;
}

/** Low-frequency wobble so lines look hand-drawn. */
export function wobbler(rng: Rng, amp: number) {
  const ph = [rng() * 6.28, rng() * 6.28, rng() * 6.28];
  const fr = [1 + rng() * 2, 3 + rng() * 3, 7 + rng() * 4];
  return (t: number) => amp * (Math.sin(t * fr[0] + ph[0]) * 0.6 + Math.sin(t * fr[1] + ph[1]) * 0.3 + Math.sin(t * fr[2] + ph[2]) * 0.1);
}

export const HOLO = ['#e9e3ff', '#ffd6f5', '#d6fff6', '#fff3c4', '#d8e6ff', '#ffd6f5'];
export function holoGradient(x: Ctx, x0: number, y0: number, x1: number, y1: number, stops = HOLO) {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}
export function chromeGradient(x: Ctx, y0: number, y1: number) {
  const g = x.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.38, '#c7cad6'); g.addColorStop(0.5, '#7d8195');
  g.addColorStop(0.62, '#e8eaf2'); g.addColorStop(1, '#9aa0b4');
  return g;
}

export function todayStr() {
  const n = new Date();
  return `${n.getFullYear()}.${String(n.getMonth() + 1).padStart(2, '0')}.${String(n.getDate()).padStart(2, '0')}`;
}
