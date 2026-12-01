// Hand-drawn white pen doodles: circles round faces, hearts, arrows, underlines, sparkle marks.
import { type Ctx, type Rng, wobbler, heartPoints } from './util';
import type { DoodleDeco } from './types';

type Pts = [number, number][];
export type DoodleKind = 'heart' | 'circle' | 'arrow' | 'underline' | 'sparkles' | 'star' | 'hearts' | 'swirl' | 'speech';

function wob(pts: Pts, rng: Rng, amp: number): Pts {
  const f = wobbler(rng, amp), g = wobbler(rng, amp);
  return pts.map(([x, y], i) => { const t = i / pts.length * 6.28; return [x + f(t), y + g(t)]; });
}
function starPts(r: number): Pts {
  const p: Pts = [];
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? r * 0.45 : r; p.push([Math.cos(a) * q, Math.sin(a) * q]); }
  return p;
}

/** Returns strokes in a local box of w×h centred on 0,0. */
export function makeDoodle(kind: DoodleKind, w: number, h: number, rng: Rng): Pts[] {
  const a = Math.min(w, h) * 0.025;
  switch (kind) {
    case 'heart': { const p = heartPoints(w, h, 80); p.push(p[0], p[1], p[2]); return [wob(p, rng, a)]; }
    case 'circle': {
      const p: Pts = []; const start = rng() * 6.28, n = 90, over = 1.12 + rng() * 0.1;
      for (let i = 0; i <= n * over; i++) { const t = start + (i / n) * 6.28; const k = 1 + (i / n) * 0.06; p.push([Math.cos(t) * (w / 2) * k, Math.sin(t) * (h / 2) * k]); }
      return [wob(p, rng, a * 1.5)];
    }
    case 'arrow': {
      const p: Pts = []; const bend = (rng() - 0.5) * h * 0.8;
      for (let i = 0; i <= 30; i++) { const t = i / 30; p.push([-w / 2 + w * t, -h / 2 + h * t + Math.sin(t * Math.PI) * bend]); }
      const [ex, ey] = p[p.length - 1], [px, py] = p[p.length - 4]; const ang = Math.atan2(ey - py, ex - px), L = Math.max(w, h) * 0.22;
      const head: Pts = [[ex + Math.cos(ang + 2.6) * L, ey + Math.sin(ang + 2.6) * L], [ex, ey], [ex + Math.cos(ang - 2.6) * L, ey + Math.sin(ang - 2.6) * L]];
      return [wob(p, rng, a), head];
    }
    case 'underline': {
      const p: Pts = [];
      for (let i = 0; i <= 40; i++) { const t = i / 40; p.push([-w / 2 + w * t, Math.sin(t * Math.PI * 3) * h * 0.25 + (t - 0.5) * h * 0.3]); }
      return [wob(p, rng, a)];
    }
    case 'sparkles': {
      const out: Pts[] = []; const n = 3;
      for (let i = 0; i < n; i++) {
        const cx = (rng() - 0.5) * w * 0.7, cy = (rng() - 0.5) * h * 0.7, r = Math.min(w, h) * (0.14 + rng() * 0.12);
        out.push([[cx, cy - r], [cx, cy + r]], [[cx - r, cy], [cx + r, cy]]);
        if (rng() < 0.6) { const q = r * 0.5; out.push([[cx - q, cy - q], [cx + q, cy + q]], [[cx + q, cy - q], [cx - q, cy + q]]); }
      }
      return out;
    }
    case 'star': return [wob(starPts(Math.min(w, h) / 2), rng, a)];
    case 'hearts': {
      const out: Pts[] = [];
      for (let i = 0; i < 3; i++) { const s = Math.min(w, h) * (0.3 + i * 0.12), cx = -w / 2 + w * (0.2 + i * 0.32), cy = h * (0.25 - i * 0.22); out.push(wob(heartPoints(s, s * 0.9, 40).map(([x, y]) => [x + cx, y + cy] as [number, number]).concat([[cx, cy - s * 0.3]]), rng, a * 0.5)); }
      return out;
    }
    case 'swirl': {
      const p: Pts = [];
      for (let i = 0; i <= 80; i++) { const t = i / 80, r = (0.08 + t * 0.92) * Math.min(w, h) / 2, ang = t * 6.28 * 2.2; p.push([Math.cos(ang) * r * (w / Math.min(w, h)), Math.sin(ang) * r]); }
      return [wob(p, rng, a * 0.6)];
    }
    case 'speech': {
      const p: Pts = [];
      for (let i = 0; i <= 70; i++) { const t = (i / 70) * 6.28; p.push([Math.cos(t) * w / 2, Math.sin(t) * h * 0.4 - h * 0.08]); if (i === 52) { p.push([-w * 0.25, h * 0.5], [-w * 0.12, h * 0.3]); } }
      return [wob(p, rng, a)];
    }
  }
}

export function drawDoodle(x: Ctx, d: DoodleDeco) {
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  const path = () => { x.beginPath(); for (const s of d.strokes) s.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); };
  if (d.glow) { x.shadowColor = d.glow; x.shadowBlur = d.width * 1.6; x.strokeStyle = d.glow; x.lineWidth = d.width * 1.9; path(); x.stroke(); x.shadowBlur = 0; }
  x.strokeStyle = d.color; x.lineWidth = d.width; path(); x.stroke();
  x.restore();
}
