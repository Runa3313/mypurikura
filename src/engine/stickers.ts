// Deco sticker library — 9 categories, every sticker drawn with the material system
// (puffy enamel, candy glass, metal, satin, rhinestone, pearl, glitter). No emoji, no bitmaps:
// each is rendered at the exact pixel size it is shown at, so it stays crisp.
import { type Ctx, mk, ctx2d, heartPoints, mulberry32 } from './util';
import { leopardTile } from './patterns';
import {
  type Shape, type Tone, TONES, puffy, glass, metal, glitter, satin, rhinestone, pearlBead, specular, innerShadow, fillShape, clipTo, dropShadow, glint, twinkle, holoFill,
} from './materials';

export type StickerCat = 'heart' | 'gyaru' | 'angel' | 'sparkle' | 'seasonal' | 'doodle';
export const CATEGORIES: { id: StickerCat; name: string; jp: string }[] = [
  { id: 'heart', name: 'HEART', jp: 'ハート' }, { id: 'gyaru', name: 'GYARU', jp: 'ギャル' }, { id: 'angel', name: 'ANGEL', jp: 'エンジェル' },
  { id: 'sparkle', name: 'SPARKLE', jp: 'キラキラ' }, { id: 'seasonal', name: 'SEASONAL', jp: 'イベント' }, { id: 'doodle', name: 'DOODLE', jp: 'らくがき' },
];
export interface StickerDef { id: string; name: string; cat: StickerCat; aspect?: number; draw: (x: Ctx, s: number) => void }

/* ---------- shapes ---------- */
const heart = (w: number, h: number, cx = 0, cy = 0): Shape => (x) => { heartPoints(w, h, 120).forEach(([a, b], i) => (i ? x.lineTo(a + cx, b + cy) : x.moveTo(a + cx, b + cy))); x.closePath(); };
const circle = (r: number, cx = 0, cy = 0): Shape => (x) => { x.moveTo(cx + r, cy); x.arc(cx, cy, r, 0, Math.PI * 2); };
const ellipse = (rx: number, ry: number, cx = 0, cy = 0, rot = 0): Shape => (x) => { x.moveTo(cx + Math.cos(rot) * rx, cy + Math.sin(rot) * rx); x.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); };
const rrect = (w: number, h: number, r: number, cx = 0, cy = 0): Shape => (x) => { x.roundRect(cx - w / 2, cy - h / 2, w, h, r); };
const star = (R: number, inner = 0.48, round = 0.12, rot = 0): Shape => (x) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + rot + (i * Math.PI) / 5; const q = i % 2 ? R * inner : R; pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
  // rounded corners via arcTo
  const n = pts.length; const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  const m0 = mid(pts[n - 1], pts[0]); x.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], m = mid(p, q); x.arcTo(p[0], p[1], m[0], m[1], R * round * (i % 2 ? 0.5 : 1)); }
  x.closePath();
};
const union = (...sh: Shape[]): Shape => (x) => sh.forEach((s) => s(x));
const petal = (len: number, wid: number, ang: number, dist = 0): Shape => (x) => {
  const c = Math.cos(ang), s = Math.sin(ang), P = (u: number, v: number) => [dist * c + u * c - v * s, dist * s + u * s + v * c] as const;
  const a = P(0, 0), b1 = P(len * 0.35, -wid), b2 = P(len * 0.95, -wid * 0.9), e = P(len, 0), c1 = P(len * 0.95, wid * 0.9), c2 = P(len * 0.35, wid);
  x.moveTo(a[0], a[1]); x.bezierCurveTo(b1[0], b1[1], b2[0], b2[1], e[0], e[1]); x.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], a[0], a[1]); x.closePath();
};

function bow(x: Ctx, s: number, t: Tone, center?: 'pearl' | 'gem' | 'knot') {
  const lobe = (d: number): Shape => (q) => {
    q.moveTo(0, -s * 0.02);
    q.bezierCurveTo(d * s * 0.12, -s * 0.36, d * s * 0.5, -s * 0.36, d * s * 0.47, -s * 0.06);
    q.bezierCurveTo(d * s * 0.5, s * 0.2, d * s * 0.16, s * 0.18, 0, s * 0.04); q.closePath();
  };
  const tail = (d: number): Shape => (q) => {
    q.moveTo(d * s * 0.02, s * 0.03); q.bezierCurveTo(d * s * 0.12, s * 0.2, d * s * 0.2, s * 0.32, d * s * 0.28, s * 0.46);
    q.lineTo(d * s * 0.17, s * 0.41); q.lineTo(d * s * 0.12, s * 0.49); q.bezierCurveTo(d * s * 0.06, s * 0.3, -d * s * 0.02, s * 0.16, -d * s * 0.05, s * 0.05); q.closePath();
  };
  dropShadow(x, union(lobe(-1), lobe(1), tail(-1), tail(1)), s);
  for (const d of [-1, 1]) satin(x, tail(d), t, -s * 0.1 * d, 0, s * 0.25 * d, s * 0.1, s);
  for (const d of [-1, 1]) {
    satin(x, lobe(d), t, 0, -s * 0.34, 0, s * 0.18, s);
    clipTo(x, lobe(d), () => { // folds: creases radiating from the knot
      x.strokeStyle = 'rgba(80,0,40,.28)'; x.lineWidth = s * 0.018; x.lineCap = 'round';
      for (const k of [-0.18, 0, 0.14]) { x.beginPath(); x.moveTo(d * s * 0.06, 0); x.quadraticCurveTo(d * s * 0.24, k * s - s * 0.05, d * s * 0.44, k * s * 1.2 - s * 0.04); x.stroke(); }
      x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = s * 0.014;
      x.beginPath(); x.moveTo(d * s * 0.1, -s * 0.06); x.quadraticCurveTo(d * s * 0.26, -s * 0.24, d * s * 0.4, -s * 0.2); x.stroke();
    });
  }
  const knot = ellipse(s * 0.085, s * 0.105, 0, -s * 0.01);
  satin(x, knot, t, -s * 0.09, 0, s * 0.09, 0, s);
  if (center === 'pearl') pearlBead(x, 0, -s * 0.01, s * 0.06);
  if (center === 'gem') rhinestone(x, 0, -s * 0.01, s * 0.055, TONES.pink);
}

function rose(x: Ctx, s: number, t: Tone = TONES.hot) {
  dropShadow(x, circle(s * 0.38), s);
  for (const [a, l] of [[0.7, 1], [2.5, 0.9], [4.3, 0.8]]) { // leaves
    const sh = petal(s * 0.34 * l, s * 0.12, a, s * 0.24);
    const g = x.createLinearGradient(0, 0, Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55); g.addColorStop(0, '#1f6b3a'); g.addColorStop(1, '#6fcf7a');
    fillShape(x, sh, g); innerShadow(x, sh, 'rgba(0,40,10,.5)', s * 0.02, 0, -s * 0.01);
  }
  for (let ring = 0; ring < 3; ring++) {
    const n = 5 + ring, R = s * (0.36 - ring * 0.1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.6;
      const sh = ellipse(R * 0.52, R * 0.42, Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45, a);
      const g = x.createRadialGradient(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, 0, 0, 0, R);
      g.addColorStop(0, ring === 0 ? t.light : t.base); g.addColorStop(1, t.dark);
      fillShape(x, sh, g); innerShadow(x, sh, 'rgba(70,0,30,.45)', s * 0.025, Math.cos(a) * s * 0.01, Math.sin(a) * s * 0.01);
    }
  }
  const core = circle(s * 0.08); fillShape(x, core, t.dark);
  x.strokeStyle = t.light; x.lineWidth = s * 0.015; x.beginPath(); x.arc(0, 0, s * 0.05, 0, 4.5); x.stroke();
  specular(x, circle(s * 0.36), -s * 0.14, -s * 0.16, s * 0.12, s * 0.06, -0.6, 0.6);
}

function leopardPattern(x: Ctx, s: number) { const p = x.createPattern(leopardTile('#ffb8d9', '#ff5fa8', '#1c0d14'), 'repeat')!; p.setTransform(new DOMMatrix().scale(s / 360)); return p; }

function engrave(x: Ctx, text: string, s: number, font: string, y = 0, color = 'rgba(60,40,50,.75)') {
  x.save(); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText(text, s * 0.006, y + s * 0.008); x.fillStyle = color; x.fillText(text, 0, y); x.restore();
}
function penDoodle(x: Ctx, s: number, path: (x: Ctx) => void, color = '#ffffff', glow = '#ff2e93') {
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  x.shadowColor = glow; x.shadowBlur = s * 0.05; x.strokeStyle = glow; x.lineWidth = s * 0.07; x.beginPath(); path(x); x.stroke();
  x.shadowBlur = 0; x.strokeStyle = color; x.lineWidth = s * 0.035; x.beginPath(); path(x); x.stroke(); x.restore();
}

const WING: Tone = { light: '#ffffff', base: '#ffffff', dark: '#f0c9e4' };

export const STICKERS: StickerDef[] = [
  /* ---------------- Hearts & Love ---------------- */
  { id: 'puffyHeart', name: 'Puffy heart', cat: 'heart', draw: (x, s) => puffy(x, heart(s * 0.92, s * 0.84), TONES.pink, s) },
  { id: 'enamelHeart', name: 'Enamel pin heart', cat: 'heart', draw: (x, s) => {
    metal(x, heart(s * 0.94, s * 0.86), s, 'gold'); puffy(x, heart(s * 0.76, s * 0.7, 0, s * 0.01), TONES.red, s * 0.85);
    twinkle(x, s * 0.22, -s * 0.24, s * 0.06);
  } },
  { id: 'rhinestoneHeart', name: 'Rhinestone heart', cat: 'heart', draw: (x, s) => {
    const H = heart(s * 0.94, s * 0.86); metal(x, H, s, 'silver');
    const rng = mulberry32(3), r = s * 0.052;
    clipTo(x, heart(s * 0.82, s * 0.75), () => { for (let yy = -s * 0.44; yy < s * 0.5; yy += r * 1.95) for (let xx = -s * 0.5; xx < s * 0.5; xx += r * 1.95) rhinestone(x, xx + ((Math.round(yy / r) % 2) ? r : 0), yy, r * 0.9, TONES.pink, rng); });
  } },
  { id: 'crystalHeart', name: 'Crystal glass heart', cat: 'heart', draw: (x, s) => glass(x, heart(s * 0.92, s * 0.84), TONES.pink, s) },
  { id: 'gemHeart', name: 'Faceted gem heart', cat: 'heart', draw: (x, s) => {
    const H = heart(s * 0.94, s * 0.86); metal(x, H, s, 'silver');
    const inner = heart(s * 0.8, s * 0.73, 0, s * 0.005);
    const g = x.createLinearGradient(-s * 0.4, -s * 0.4, s * 0.4, s * 0.4); g.addColorStop(0, '#ffe0f0'); g.addColorStop(0.35, '#ff5fb0'); g.addColorStop(0.7, '#d4007a'); g.addColorStop(1, '#ff9fd0');
    fillShape(x, inner, g);
    clipTo(x, inner, () => { // facets: radial cuts from a table in the middle
      const pts: [number, number][] = [[-0.4, -0.22], [-0.2, -0.38], [0, -0.18], [0.2, -0.38], [0.4, -0.22], [0.3, 0.1], [0, 0.4], [-0.3, 0.1]];
      pts.forEach(([a, b], i) => { const [c, d] = pts[(i + 1) % pts.length]; x.beginPath(); x.moveTo(0, -0.02 * s); x.lineTo(a * s, b * s); x.lineTo(c * s, d * s); x.closePath();
        x.fillStyle = i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(120,0,60,.18)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = s * 0.008; x.stroke(); });
      x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.moveTo(-0.14 * s, -0.12 * s); x.lineTo(0.14 * s, -0.12 * s); x.lineTo(0.1 * s, 0.08 * s); x.lineTo(-0.1 * s, 0.08 * s); x.closePath(); x.fill();
    });
    specular(x, inner, -s * 0.18, -s * 0.2, s * 0.14, s * 0.06, -0.6, 0.9); twinkle(x, s * 0.2, -s * 0.26, s * 0.08); twinkle(x, -s * 0.06, s * 0.18, s * 0.05);
  } },
  { id: 'glitterHeart', name: 'Glitter heart', cat: 'heart', draw: (x, s) => glitter(x, heart(s * 0.92, s * 0.84), TONES.hot, s, 11) },
  { id: 'heartLock', name: 'Heart padlock', cat: 'heart', aspect: 1, draw: (x, s) => {
    x.save(); x.lineCap = 'round'; const sh: Shape = (q) => { q.arc(0, -s * 0.16, s * 0.2, Math.PI, 0); };
    x.shadowColor = 'rgba(70,0,35,.3)'; x.shadowBlur = s * 0.04; x.beginPath(); sh(x); x.strokeStyle = '#8a8fa3'; x.lineWidth = s * 0.08; x.stroke();
    x.shadowBlur = 0; x.beginPath(); sh(x); x.strokeStyle = '#eef0f6'; x.lineWidth = s * 0.035; x.stroke(); x.restore();
    metal(x, heart(s * 0.84, s * 0.72, 0, s * 0.14), s, 'rose');
    fillShape(x, union(circle(s * 0.045, 0, s * 0.1), rrect(s * 0.03, s * 0.1, s * 0.01, 0, s * 0.17)), '#5a2a40');
  } },
  { id: 'loveLetter', name: 'Love letter', cat: 'heart', aspect: 0.75, draw: (x, s) => {
    const env = rrect(s * 0.9, s * 0.62, s * 0.05); puffy(x, env, TONES.white, s, { flat: true });
    x.strokeStyle = '#e8bcd3'; x.lineWidth = s * 0.02; x.beginPath(); x.moveTo(-s * 0.43, -s * 0.27); x.lineTo(0, s * 0.06); x.lineTo(s * 0.43, -s * 0.27); x.stroke();
    puffy(x, heart(s * 0.26, s * 0.24, 0, s * 0.06), TONES.hot, s * 0.4);
  } },
  { id: 'twinHearts', name: 'Twin hearts', cat: 'heart', draw: (x, s) => {
    x.save(); x.translate(-s * 0.14, s * 0.02); x.rotate(-0.25); puffy(x, heart(s * 0.6, s * 0.55), TONES.lilac, s * 0.7); x.restore();
    x.save(); x.translate(s * 0.14, -s * 0.04); x.rotate(0.2); puffy(x, heart(s * 0.62, s * 0.57), TONES.pink, s * 0.72); x.restore();
  } },
  /* ---------------- Gyaru ---------------- */
  { id: 'lips', name: 'Glossy lips', cat: 'gyaru', aspect: 0.6, draw: (x, s) => {
    const top: Shape = (q) => { q.moveTo(-s * 0.46, 0); q.bezierCurveTo(-s * 0.3, -s * 0.24, -s * 0.12, -s * 0.26, 0, -s * 0.12); q.bezierCurveTo(s * 0.12, -s * 0.26, s * 0.3, -s * 0.24, s * 0.46, 0); q.bezierCurveTo(s * 0.2, s * 0.03, -s * 0.2, s * 0.03, -s * 0.46, 0); q.closePath(); };
    const bot: Shape = (q) => { q.moveTo(-s * 0.46, s * 0.02); q.bezierCurveTo(-s * 0.2, s * 0.08, s * 0.2, s * 0.08, s * 0.46, s * 0.02); q.bezierCurveTo(s * 0.3, s * 0.3, -s * 0.3, s * 0.3, -s * 0.46, s * 0.02); q.closePath(); };
    puffy(x, top, TONES.hot, s, { hx: -0.15, hy: -0.12 }); puffy(x, bot, TONES.hot, s, { hx: -0.08, hy: 0.1 });
    specular(x, bot, s * 0.05, s * 0.14, s * 0.16, s * 0.04, 0, 0.95);
  } },
  { id: 'leopardHeart', name: 'Leopard heart', cat: 'gyaru', draw: (x, s) => {
    const H = heart(s * 0.92, s * 0.84); dropShadow(x, H, s); fillShape(x, H, leopardPattern(x, s));
    innerShadow(x, H, 'rgba(60,0,30,.55)', s * 0.06, -s * 0.02, -s * 0.035);
    x.save(); x.beginPath(); H(x); x.lineWidth = s * 0.05; x.strokeStyle = '#ffcc33'; x.stroke(); x.lineWidth = s * 0.015; x.strokeStyle = '#fff6c4'; x.stroke(); x.restore();
    specular(x, H, -s * 0.2, -s * 0.18, s * 0.18, s * 0.08, -0.6, 0.85); glint(x, -s * 0.25, -s * 0.22, s * 0.03);
  } },
  { id: 'crown', name: 'Tiara crown', cat: 'gyaru', aspect: 0.82, draw: (x, s) => {
    const C: Shape = (q) => { q.moveTo(-s * 0.42, s * 0.2); q.lineTo(-s * 0.48, -s * 0.2); q.quadraticCurveTo(-s * 0.32, -s * 0.02, -s * 0.2, -s * 0.06); q.lineTo(0, -s * 0.34);
      q.lineTo(s * 0.2, -s * 0.06); q.quadraticCurveTo(s * 0.32, -s * 0.02, s * 0.48, -s * 0.2); q.lineTo(s * 0.42, s * 0.2); q.closePath(); };
    metal(x, C, s, 'gold'); metal(x, rrect(s * 0.9, s * 0.12, s * 0.04, 0, s * 0.18), s, 'gold');
    rhinestone(x, 0, s * 0.06, s * 0.07, TONES.hot); rhinestone(x, -s * 0.24, s * 0.1, s * 0.045, TONES.sky); rhinestone(x, s * 0.24, s * 0.1, s * 0.045, TONES.sky);
    for (const [px, py] of [[-0.48, -0.2], [0, -0.34], [0.48, -0.2]]) pearlBead(x, px * s, py * s, s * 0.05);
  } },
  { id: 'nail', name: 'Deco nail', cat: 'gyaru', aspect: 1, draw: (x, s) => {
    x.save(); x.rotate(0.45);
    const N: Shape = (q) => { q.moveTo(-s * 0.14, s * 0.4); q.bezierCurveTo(-s * 0.2, s * 0.05, -s * 0.12, -s * 0.34, 0, -s * 0.48); q.bezierCurveTo(s * 0.12, -s * 0.34, s * 0.2, s * 0.05, s * 0.14, s * 0.4); q.quadraticCurveTo(0, s * 0.46, -s * 0.14, s * 0.4); q.closePath(); };
    puffy(x, N, TONES.baby, s, { hx: -0.06, hy: -0.15 });
    clipTo(x, N, () => { const g = x.createLinearGradient(0, -s * 0.5, 0, -s * 0.1); g.addColorStop(0, '#ff2e93'); g.addColorStop(1, 'rgba(255,46,147,0)'); x.fillStyle = g; x.fillRect(-s, -s, 2 * s, s); });
    rhinestone(x, 0, s * 0.12, s * 0.045, TONES.white); rhinestone(x, -s * 0.05, s * 0.24, s * 0.03, TONES.pink); rhinestone(x, s * 0.05, s * 0.24, s * 0.03, TONES.pink);
    x.restore();
  } },
  { id: 'lipstick', name: 'Lipstick', cat: 'gyaru', aspect: 1, draw: (x, s) => {
    x.save(); x.rotate(-0.4);
    const bullet: Shape = (q) => { q.moveTo(-s * 0.1, -s * 0.12); q.lineTo(-s * 0.1, -s * 0.3); q.quadraticCurveTo(0, -s * 0.5, s * 0.1, -s * 0.42); q.lineTo(s * 0.1, -s * 0.12); q.closePath(); };
    puffy(x, bullet, TONES.hot, s * 0.8); metal(x, rrect(s * 0.24, s * 0.16, s * 0.02, 0, -s * 0.04), s, 'gold');
    metal(x, rrect(s * 0.28, s * 0.46, s * 0.05, 0, s * 0.26), s, 'rose'); rhinestone(x, 0, s * 0.26, s * 0.05, TONES.pink);
    x.restore();
  } },
  { id: 'cherries', name: 'Glass cherries', cat: 'gyaru', draw: (x, s) => {
    x.save(); x.lineCap = 'round'; x.strokeStyle = '#2d7a3a'; x.lineWidth = s * 0.03;
    x.beginPath(); x.moveTo(-s * 0.2, s * 0.1); x.quadraticCurveTo(-s * 0.06, -s * 0.2, s * 0.06, -s * 0.4); x.stroke();
    x.beginPath(); x.moveTo(s * 0.2, s * 0.14); x.quadraticCurveTo(s * 0.15, -s * 0.16, s * 0.06, -s * 0.4); x.stroke(); x.restore();
    const leaf = petal(s * 0.3, s * 0.09, -0.4, 0); x.save(); x.translate(s * 0.06, -s * 0.4); fillShape(x, leaf, '#4fbf5f'); innerShadow(x, leaf, 'rgba(0,50,10,.5)', s * 0.02, 0, -s * 0.01); x.restore();
    glass(x, circle(s * 0.18, -s * 0.2, s * 0.24), TONES.red, s * 0.9); glass(x, circle(s * 0.18, s * 0.21, s * 0.28), TONES.red, s * 0.9);
  } },
  { id: 'decoPhone', name: 'Deco flip phone', cat: 'gyaru', aspect: 1, draw: (x, s) => {
    x.save(); x.rotate(-0.18);
    puffy(x, rrect(s * 0.38, s * 0.44, s * 0.07, 0, -s * 0.23), TONES.pink, s, { flat: true });
    puffy(x, rrect(s * 0.38, s * 0.44, s * 0.07, 0, s * 0.23), TONES.pink, s, { flat: true });
    const scr = rrect(s * 0.26, s * 0.28, s * 0.03, 0, -s * 0.24); fillShape(x, scr, '#1a1020');
    fillShape(x, rrect(s * 0.22, s * 0.24, s * 0.02, 0, -s * 0.24), holoFill(x, -s * 0.1, -s * 0.36, s * 0.1, -s * 0.12));
    puffy(x, heart(s * 0.1, s * 0.09, 0, -s * 0.24), TONES.hot, s * 0.2);
    const rng = mulberry32(5); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) rhinestone(x, -s * 0.1 + c * s * 0.1, s * 0.09 + r * s * 0.085, s * 0.033, r === 0 && c === 1 ? TONES.sky : TONES.white, rng);
    x.restore();
    x.save(); x.strokeStyle = '#ff2e93'; x.lineWidth = s * 0.014; x.beginPath(); x.moveTo(s * 0.14, -s * 0.44); x.quadraticCurveTo(s * 0.34, -s * 0.44, s * 0.34, -s * 0.24); x.stroke(); x.restore();
    puffy(x, heart(s * 0.13, s * 0.12, s * 0.34, -s * 0.18), TONES.hot, s * 0.24);
  } },
  /* ---------------- Ribbons & Pearls ---------------- */
  { id: 'satinBow', name: 'Pink satin bow', cat: 'heart', draw: (x, s) => bow(x, s, TONES.pink, 'knot') },
  { id: 'blackBow', name: 'Black satin bow', cat: 'heart', draw: (x, s) => bow(x, s, TONES.black, 'gem') },
  { id: 'pearlBow', name: 'Baby bow with pearl', cat: 'angel', draw: (x, s) => bow(x, s, TONES.baby, 'pearl') },
  { id: 'pearlStrand', name: 'Pearl strand', cat: 'angel', aspect: 0.6, draw: (x, s) => {
    for (let i = 0; i <= 12; i++) { const t = i / 12, a = Math.PI * (0.1 + t * 0.8); pearlBead(x, -Math.cos(a) * s * 0.44, Math.sin(a) * s * 0.3 - s * 0.12, s * (0.045 + Math.sin(t * Math.PI) * 0.015)); }
    puffy(x, heart(s * 0.16, s * 0.15, 0, s * 0.24), TONES.hot, s * 0.3);
  } },
  { id: 'pearlHeart', name: 'Pearl heart', cat: 'angel', draw: (x, s) => {
    const pts = heartPoints(s * 0.86, s * 0.78, 34); for (const [a, b] of pts) pearlBead(x, a, b + s * 0.02, s * 0.042);
    x.save(); x.translate(0, -s * 0.24); x.scale(0.36, 0.36); bow(x, s, TONES.pink, 'knot'); x.restore();
  } },
  { id: 'banner', name: 'Satin banner', cat: 'heart', aspect: 0.45, draw: (x, s) => {
    const B: Shape = (q) => { q.moveTo(-s * 0.36, -s * 0.1); q.quadraticCurveTo(0, -s * 0.2, s * 0.36, -s * 0.1); q.lineTo(s * 0.36, s * 0.06); q.quadraticCurveTo(0, -s * 0.04, -s * 0.36, s * 0.06); q.closePath(); };
    const tail = (d: number): Shape => (q) => { q.moveTo(d * s * 0.3, -s * 0.06); q.lineTo(d * s * 0.5, -s * 0.04); q.lineTo(d * s * 0.42, s * 0.02); q.lineTo(d * s * 0.5, s * 0.1); q.lineTo(d * s * 0.3, s * 0.1); q.closePath(); };
    for (const d of [-1, 1]) satin(x, tail(d), TONES.hot, 0, -s * 0.06, 0, s * 0.1, s);
    dropShadow(x, B, s); satin(x, B, TONES.pink, 0, -s * 0.18, 0, s * 0.06, s);
    x.save(); x.font = `${s * 0.15}px Pacifico, cursive`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.shadowColor = '#99004a'; x.shadowOffsetY = s * 0.01; x.fillText('Love♡', 0, -s * 0.065); x.restore();
  } },
  { id: 'angelWings', name: 'Angel wings', cat: 'angel', aspect: 0.62, draw: (x, s) => {
    for (const d of [-1, 1]) {
      x.save(); x.scale(d, 1);
      const rows: [number, number, number, number, number][] = [[0.36, 0.16, 0.12, 0.07, 0.2], [0.32, 0.06, 0.16, 0.09, 0], [0.26, -0.05, 0.19, 0.1, -0.25], [0.16, -0.14, 0.2, 0.12, -0.45]];
      for (const [cx, cy, rx, ry, rot] of rows) puffy(x, ellipse(rx * s, ry * s, cx * s, cy * s, rot), WING, s * 0.6, { hx: 0, hy: -0.05 });
      for (let i = 0; i < 4; i++) puffy(x, ellipse(s * 0.05, s * 0.15, s * (0.44 - i * 0.035), s * (-0.2 + i * 0.05), 0.6), WING, s * 0.35);
      x.restore();
    }
    puffy(x, heart(s * 0.2, s * 0.18, 0, s * 0.02), TONES.pink, s * 0.35);
    x.save(); x.strokeStyle = '#ffcc33'; x.shadowColor = '#fff3a0'; x.shadowBlur = s * 0.04; x.lineWidth = s * 0.025; x.beginPath(); x.ellipse(0, -s * 0.24, s * 0.12, s * 0.035, 0, 0, 7); x.stroke(); x.restore();
  } },
  /* ---------------- Sparkles & Stars ---------------- */
  { id: 'silverStar', name: 'Metallic silver star', cat: 'sparkle', draw: (x, s) => { metal(x, star(s * 0.48, 0.5, 0.14, -0.1), s, 'silver'); twinkle(x, s * 0.16, -s * 0.2, s * 0.09); } },
  { id: 'goldStar', name: 'Gold star', cat: 'sparkle', draw: (x, s) => { metal(x, star(s * 0.46, 0.5, 0.14, 0.12), s, 'gold'); rhinestone(x, 0, s * 0.02, s * 0.07, TONES.pink); } },
  { id: 'holoStar', name: 'Holo puffy star', cat: 'sparkle', draw: (x, s) => {
    const S = star(s * 0.47, 0.52, 0.2); dropShadow(x, S, s); fillShape(x, S, holoFill(x, -s * 0.4, -s * 0.4, s * 0.4, s * 0.4));
    innerShadow(x, S, 'rgba(90,40,140,.45)', s * 0.05, -s * 0.02, -s * 0.03); innerShadow(x, S, 'rgba(255,255,255,.9)', s * 0.03, s * 0.01, s * 0.02);
    specular(x, S, -s * 0.1, -s * 0.16, s * 0.16, s * 0.07, -0.5, 0.9); glint(x, -s * 0.14, -s * 0.2, s * 0.025);
  } },
  { id: 'sparkle', name: 'Kira sparkle', cat: 'sparkle', draw: (x, s) => {
    const S: Shape = (q) => { const R = s * 0.46; q.moveTo(0, -R); q.quadraticCurveTo(R * 0.1, -R * 0.1, R, 0); q.quadraticCurveTo(R * 0.1, R * 0.1, 0, R); q.quadraticCurveTo(-R * 0.1, R * 0.1, -R, 0); q.quadraticCurveTo(-R * 0.1, -R * 0.1, 0, -R); q.closePath(); };
    x.save(); x.shadowColor = '#fff3a0'; x.shadowBlur = s * 0.12; fillShape(x, S, '#fff'); x.restore();
    glitter(x, S, TONES.gold, s, 4, ['#ffffff', '#fffbe0']); twinkle(x, s * 0.3, -s * 0.3, s * 0.1); twinkle(x, -s * 0.28, s * 0.3, s * 0.07);
  } },
  { id: 'shootingStar', name: 'Shooting star', cat: 'sparkle', aspect: 0.8, draw: (x, s) => {
    const cols = ['#ff6fb5', '#ffcc33', '#8ff0cf', '#8fd8ff', '#c9a7ff'];
    x.save(); x.lineCap = 'round'; cols.forEach((c, i) => { x.strokeStyle = c; x.lineWidth = s * 0.045; x.globalAlpha = 0.9; x.beginPath(); x.moveTo(s * 0.1, -s * 0.02 + (i - 2) * s * 0.045); x.quadraticCurveTo(-s * 0.2, s * 0.06 + (i - 2) * s * 0.05, -s * 0.48, s * 0.28 + (i - 2) * s * 0.04); x.stroke(); }); x.restore();
    x.save(); x.translate(s * 0.18, -s * 0.1); metal(x, star(s * 0.26, 0.5, 0.15), s * 0.6, 'gold'); x.restore();
  } },
  { id: 'starTrio', name: 'Chrome star trio', cat: 'sparkle', draw: (x, s) => {
    for (const [cx, cy, r, rot] of [[-0.18, 0.12, 0.26, -0.2], [0.2, -0.16, 0.2, 0.25], [0.22, 0.24, 0.13, 0.1]] as const) { x.save(); x.translate(cx * s, cy * s); metal(x, star(r * s, 0.48, 0.12, rot), s * r * 2, 'silver'); x.restore(); }
    twinkle(x, -s * 0.1, -s * 0.28, s * 0.07);
  } },
  { id: 'cloud', name: 'Puffy cloud', cat: 'angel', aspect: 0.68, draw: (x, s) => {
    const C = union(circle(s * 0.16, -s * 0.24, s * 0.06), circle(s * 0.22, -s * 0.04, -s * 0.06), circle(s * 0.18, s * 0.2, -s * 0.0), circle(s * 0.13, s * 0.36, s * 0.08), rrect(s * 0.72, s * 0.2, s * 0.1, 0, s * 0.1));
    puffy(x, C, TONES.white, s, { hx: -0.1, hy: -0.12 });
    fillShape(x, union(circle(s * 0.022, -s * 0.06, s * 0.04), circle(s * 0.022, s * 0.08, s * 0.04)), '#5a2a40');
    fillShape(x, union(ellipse(s * 0.04, s * 0.022, -s * 0.13, s * 0.09), ellipse(s * 0.04, s * 0.022, s * 0.15, s * 0.09)), 'rgba(255,110,170,.55)');
  } },
  /* ---------------- Flowers & Roses ---------------- */
  { id: 'rose', name: 'Glossy rose', cat: 'gyaru', draw: (x, s) => rose(x, s) },
  { id: 'babyRose', name: 'Baby pink rose', cat: 'gyaru', draw: (x, s) => rose(x, s, TONES.baby) },
  { id: 'hibiscus', name: 'Hibiscus', cat: 'gyaru', draw: (x, s) => {
    dropShadow(x, circle(s * 0.42), s);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2; const P: Shape = (q) => { const c = Math.cos(a), sn = Math.sin(a); q.moveTo(0, 0);
        q.bezierCurveTo(c * s * 0.2 - sn * s * 0.26, sn * s * 0.2 + c * s * 0.26, c * s * 0.52 - sn * s * 0.2, sn * s * 0.52 + c * s * 0.2, c * s * 0.48, sn * s * 0.48);
        q.bezierCurveTo(c * s * 0.52 + sn * s * 0.2, sn * s * 0.52 - c * s * 0.2, c * s * 0.2 + sn * s * 0.26, sn * s * 0.2 - c * s * 0.26, 0, 0); q.closePath(); };
      const g = x.createRadialGradient(0, 0, s * 0.02, 0, 0, s * 0.5); g.addColorStop(0, '#b3004f'); g.addColorStop(0.3, '#ff2e93'); g.addColorStop(1, '#ffb0d8');
      fillShape(x, P, g); innerShadow(x, P, 'rgba(90,0,40,.45)', s * 0.03, 0, 0);
      x.save(); x.strokeStyle = 'rgba(150,0,60,.35)'; x.lineWidth = s * 0.008; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42); x.stroke(); x.restore();
    }
    x.save(); x.strokeStyle = '#ffd34d'; x.lineWidth = s * 0.025; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(s * 0.1, -s * 0.1, s * 0.16, -s * 0.26); x.stroke();
    for (let i = 0; i < 6; i++) { x.fillStyle = '#ffe680'; x.beginPath(); x.arc(s * (0.14 + (i % 3) * 0.02), -s * (0.24 + Math.floor(i / 3) * 0.03), s * 0.016, 0, 7); x.fill(); }
    x.restore(); specular(x, circle(s * 0.44), -s * 0.18, -s * 0.18, s * 0.16, s * 0.06, -0.6, 0.45);
  } },
  { id: 'sakura', name: 'Sakura', cat: 'angel', draw: (x, s) => {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; const P: Shape = (q) => { q.save(); q.rotate(a); q.moveTo(0, 0); q.bezierCurveTo(-s * 0.2, -s * 0.1, -s * 0.18, -s * 0.42, -s * 0.05, -s * 0.44); q.lineTo(0, -s * 0.38); q.lineTo(s * 0.05, -s * 0.44); q.bezierCurveTo(s * 0.18, -s * 0.42, s * 0.2, -s * 0.1, 0, 0); q.restore(); }; puffy(x, P, TONES.baby, s * 0.75, { hx: Math.cos(a) * 0.15, hy: Math.sin(a) * 0.15 }); }
    fillShape(x, circle(s * 0.07), '#ff6fb5'); for (let i = 0; i < 6; i++) { const a = i; x.fillStyle = '#fff3a0'; x.beginPath(); x.arc(Math.cos(a) * s * 0.06, Math.sin(a) * s * 0.06, s * 0.015, 0, 7); x.fill(); }
  } },
  { id: 'daisy', name: 'Gel daisy', cat: 'angel', draw: (x, s) => {
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; puffy(x, ellipse(s * 0.2, s * 0.07, Math.cos(a) * s * 0.24, Math.sin(a) * s * 0.24, a), TONES.white, s * 0.5); }
    puffy(x, circle(s * 0.14), TONES.gold, s * 0.5);
  } },
  /* ---------------- Cute Animals ---------------- */
  { id: 'teddy', name: 'Teddy bear', cat: 'angel', draw: (x, s) => {
    const head = union(circle(s * 0.32, 0, s * 0.04), circle(s * 0.12, -s * 0.26, -s * 0.24), circle(s * 0.12, s * 0.26, -s * 0.24));
    puffy(x, head, TONES.brown, s, { hx: -0.14, hy: -0.16 });
    clipTo(x, head, () => { const rng = mulberry32(8); x.strokeStyle = 'rgba(120,70,30,.35)'; x.lineWidth = s * 0.008; for (let i = 0; i < 90; i++) { const px = (rng() - 0.5) * s * 0.8, py = (rng() - 0.5) * s * 0.8; x.beginPath(); x.moveTo(px, py); x.lineTo(px + s * 0.015, py + s * 0.02); x.stroke(); } });
    fillShape(x, union(circle(s * 0.06, -s * 0.26, -s * 0.24), circle(s * 0.06, s * 0.26, -s * 0.24)), '#f2c9a5');
    puffy(x, ellipse(s * 0.13, s * 0.1, 0, s * 0.14), { light: '#fff3e6', base: '#f5d6b8', dark: '#c99a74' }, s * 0.5, { flat: true });
    fillShape(x, union(circle(s * 0.035, -s * 0.12, -s * 0.0), circle(s * 0.035, s * 0.12, -s * 0.0), ellipse(s * 0.045, s * 0.03, 0, s * 0.1)), '#2a160c');
    fillShape(x, union(circle(s * 0.012, -s * 0.11, -s * 0.014), circle(s * 0.012, s * 0.13, -s * 0.014)), '#fff');
    fillShape(x, union(ellipse(s * 0.045, s * 0.025, -s * 0.2, s * 0.1), ellipse(s * 0.045, s * 0.025, s * 0.2, s * 0.1)), 'rgba(255,110,170,.5)');
    x.save(); x.translate(s * 0.2, -s * 0.26); x.scale(0.34, 0.34); bow(x, s, TONES.hot, 'knot'); x.restore();
  } },
  { id: 'bunny', name: 'Bunny', cat: 'angel', draw: (x, s) => {
    for (const d of [-1, 1]) { const E = ellipse(s * 0.08, s * 0.22, d * s * 0.12, -s * 0.26, d * 0.15); puffy(x, E, TONES.white, s * 0.6); fillShape(x, ellipse(s * 0.04, s * 0.15, d * s * 0.12, -s * 0.24, d * 0.15), '#ffb3d6'); }
    puffy(x, ellipse(s * 0.3, s * 0.24, 0, s * 0.12), TONES.white, s);
    fillShape(x, union(circle(s * 0.03, -s * 0.11, s * 0.08), circle(s * 0.03, s * 0.11, s * 0.08)), '#3a1a2a');
    fillShape(x, union(circle(s * 0.01, -s * 0.1, s * 0.07), circle(s * 0.01, s * 0.12, s * 0.07)), '#fff');
    fillShape(x, heart(s * 0.05, s * 0.045, 0, s * 0.15), '#ff6fb5');
    fillShape(x, union(ellipse(s * 0.045, s * 0.025, -s * 0.18, s * 0.17), ellipse(s * 0.045, s * 0.025, s * 0.18, s * 0.17)), 'rgba(255,110,170,.5)');
  } },
  { id: 'kitty', name: 'Pink kitty', cat: 'angel', draw: (x, s) => {
    const ears: Shape = (q) => { for (const d of [-1, 1]) { q.moveTo(d * s * 0.32, -s * 0.02); q.lineTo(d * s * 0.3, -s * 0.38); q.lineTo(d * s * 0.08, -s * 0.2); q.closePath(); } };
    const H = union(ellipse(s * 0.36, s * 0.28, 0, s * 0.06), ears);
    puffy(x, H, TONES.baby, s);
    fillShape(x, (q) => { for (const d of [-1, 1]) { q.moveTo(d * s * 0.27, -s * 0.06); q.lineTo(d * s * 0.26, -s * 0.28); q.lineTo(d * s * 0.13, -s * 0.18); q.closePath(); } }, '#ff8cc6');
    for (const d of [-1, 1]) { fillShape(x, ellipse(s * 0.04, s * 0.05, d * s * 0.13, s * 0.04), '#3a1a2a'); fillShape(x, circle(s * 0.014, d * s * 0.12, s * 0.02), '#fff'); }
    fillShape(x, ellipse(s * 0.025, s * 0.018, 0, s * 0.12), '#ff4fa3');
    x.save(); x.strokeStyle = '#3a1a2a'; x.lineWidth = s * 0.012; x.lineCap = 'round';
    x.beginPath(); x.arc(-s * 0.025, s * 0.14, s * 0.025, 0.2, Math.PI - 0.6); x.arc(s * 0.025, s * 0.14, s * 0.025, 0.6, Math.PI - 0.2); x.stroke();
    for (const d of [-1, 1]) for (const k of [-1, 1]) { x.beginPath(); x.moveTo(d * s * 0.2, s * 0.1 + k * s * 0.02); x.lineTo(d * s * 0.38, s * 0.08 + k * s * 0.05); x.stroke(); }
    x.restore(); for (let i = -2; i <= 2; i++) rhinestone(x, i * s * 0.07, s * 0.33 - Math.abs(i) * s * 0.012, s * 0.028, TONES.pink);
  } },
  { id: 'gummy', name: 'Gummy bear', cat: 'angel', aspect: 0.85, draw: (x, s) => {
    const B = union(circle(s * 0.17, 0, -s * 0.22), circle(s * 0.07, -s * 0.14, -s * 0.36), circle(s * 0.07, s * 0.14, -s * 0.36), ellipse(s * 0.22, s * 0.25, 0, s * 0.12),
      circle(s * 0.08, -s * 0.22, s * 0.02), circle(s * 0.08, s * 0.22, s * 0.02), circle(s * 0.09, -s * 0.14, s * 0.36), circle(s * 0.09, s * 0.14, s * 0.36));
    glass(x, B, TONES.pink, s);
    fillShape(x, union(circle(s * 0.018, -s * 0.06, -s * 0.24), circle(s * 0.018, s * 0.06, -s * 0.24)), 'rgba(120,0,50,.6)');
  } },
  /* ---------------- Friendship ---------------- */
  { id: 'bffBadge', name: 'BFF pin', cat: 'gyaru', draw: (x, s) => {
    metal(x, circle(s * 0.45), s, 'silver'); puffy(x, circle(s * 0.37), TONES.hot, s * 0.9, { flat: true });
    const rng = mulberry32(2); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; rhinestone(x, Math.cos(a) * s * 0.41, Math.sin(a) * s * 0.41, s * 0.03, TONES.white, rng); }
    x.save(); x.font = `${s * 0.25}px "Rubik Bubbles", "Mochiy Pop One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.strokeStyle = '#99004a'; x.lineWidth = s * 0.05; x.strokeText('BFF', 0, s * 0.01); x.fillStyle = '#fff'; x.fillText('BFF', 0, s * 0.01); x.restore();
    specular(x, circle(s * 0.37), -s * 0.14, -s * 0.2, s * 0.2, s * 0.08, -0.4, 0.6);
  } },
  { id: 'besties', name: 'Besties tag', cat: 'gyaru', draw: (x, s) => {
    metal(x, heart(s * 0.9, s * 0.8), s, 'rose');
    engrave(x, 'BESTIES', s, `${s * 0.13}px "Rubik Bubbles", sans-serif`, -s * 0.04, 'rgba(110,30,70,.8)');
    engrave(x, '4EVER♡', s, `${s * 0.09}px Pacifico, cursive`, s * 0.1, 'rgba(110,30,70,.8)');
    x.save(); x.strokeStyle = '#c9cdd8'; x.lineWidth = s * 0.02; x.beginPath(); x.arc(0, -s * 0.42, s * 0.05, 0, 7); x.stroke(); x.restore();
  } },
  { id: 'rings', name: 'Friendship rings', cat: 'gyaru', draw: (x, s) => {
    for (const [cx, kind, rot] of [[-0.12, 'gold', -0.3], [0.13, 'silver', 0.3]] as const) {
      x.save(); x.translate(cx * s, s * 0.06); x.rotate(rot);
      const R: Shape = (q) => { q.ellipse(0, 0, s * 0.2, s * 0.24, 0, 0, Math.PI * 2); q.ellipse(0, 0, s * 0.15, s * 0.19, 0, 0, Math.PI * 2, true); };
      metal(x, R, s * 0.6, kind); rhinestone(x, 0, -s * 0.25, s * 0.07, kind === 'gold' ? TONES.pink : TONES.sky); x.restore();
    }
  } },
  /* ---------------- Y2K Accessories ---------------- */
  { id: 'cd', name: 'Holo CD', cat: 'gyaru', draw: (x, s) => {
    const D: Shape = (q) => { q.arc(0, 0, s * 0.46, 0, Math.PI * 2); q.moveTo(s * 0.07, 0); q.arc(0, 0, s * 0.07, 0, Math.PI * 2, true); };
    dropShadow(x, D, s);
    clipTo(x, D, () => { for (let i = 0; i < 36; i++) { const cs = ['#ffd1f3', '#c8b6ff', '#a6f0ff', '#d4ffd9', '#fff3b0', '#ffc6e6']; x.fillStyle = cs[i % cs.length]; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, s * 0.5, (i / 36) * Math.PI * 2, ((i + 1.2) / 36) * Math.PI * 2); x.fill(); } });
    clipTo(x, D, () => { const g = x.createRadialGradient(0, 0, s * 0.07, 0, 0, s * 0.46); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.3, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,.4)'); x.fillStyle = g; x.fillRect(-s, -s, 2 * s, 2 * s); });
    innerShadow(x, D, 'rgba(80,60,120,.4)', s * 0.03, -s * 0.01, -s * 0.015);
    x.save(); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = s * 0.03; x.lineCap = 'round'; x.beginPath(); x.arc(0, 0, s * 0.34, -2.5, -1.7); x.stroke(); x.restore();
    twinkle(x, -s * 0.2, -s * 0.26, s * 0.07);
  } },
  { id: 'butterfly', name: 'Glitter butterfly', cat: 'sparkle', draw: (x, s) => {
    for (const d of [-1, 1]) {
      x.save(); x.scale(d, 1);
      glitter(x, ellipse(s * 0.24, s * 0.18, s * 0.22, -s * 0.13, -0.5), TONES.lilac, s, 21 + d, ['#ffffff', '#ffd1f3', '#a6f0ff']);
      glitter(x, ellipse(s * 0.15, s * 0.12, s * 0.17, s * 0.17, 0.5), TONES.pink, s * 0.8, 31 + d);
      x.save(); x.strokeStyle = '#3a1a5a'; x.lineWidth = s * 0.013; x.lineCap = 'round'; x.beginPath(); x.moveTo(s * 0.01, -s * 0.2); x.quadraticCurveTo(s * 0.06, -s * 0.36, s * 0.14, -s * 0.4); x.stroke(); x.restore();
      fillShape(x, circle(s * 0.02, s * 0.14, -s * 0.4), '#ff2e93');
      x.restore();
    }
    metal(x, ellipse(s * 0.035, s * 0.22), s * 0.5, 'silver');
    for (let i = 0; i < 3; i++) rhinestone(x, 0, -s * 0.12 + i * s * 0.1, s * 0.03, TONES.pink);
  } },
  { id: 'heartSunnies', name: 'Heart sunnies', cat: 'gyaru', aspect: 0.5, draw: (x, s) => {
    for (const d of [-1, 1]) { const H = heart(s * 0.38, s * 0.34, d * s * 0.22, 0); metal(x, heart(s * 0.44, s * 0.4, d * s * 0.22, 0), s * 0.6, 'rose'); glass(x, H, TONES.hot, s * 0.5); }
    x.save(); x.strokeStyle = '#c26a92'; x.lineWidth = s * 0.03; x.beginPath(); x.moveTo(-s * 0.05, -s * 0.06); x.quadraticCurveTo(0, -s * 0.1, s * 0.05, -s * 0.06); x.stroke(); x.restore();
  } },
  { id: 'lipGloss', name: 'Lip gloss', cat: 'gyaru', aspect: 1, draw: (x, s) => {
    x.save(); x.rotate(0.5);
    glass(x, rrect(s * 0.2, s * 0.58, s * 0.08, 0, s * 0.1), TONES.hot, s * 0.8);
    clipTo(x, rrect(s * 0.2, s * 0.58, s * 0.08, 0, s * 0.1), () => { const rng = mulberry32(4); for (let i = 0; i < 80; i++) { x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect((rng() - 0.5) * s * 0.2, (rng() - 0.3) * s * 0.6, s * 0.008, s * 0.008); } });
    metal(x, rrect(s * 0.22, s * 0.2, s * 0.05, 0, -s * 0.28), s * 0.8, 'silver');
    engrave(x, 'gloss', s, `${s * 0.06}px Pacifico, cursive`, s * 0.12, 'rgba(255,255,255,.9)');
    x.restore();
  } },
  { id: 'snapClip', name: 'Rhinestone snap clip', cat: 'gyaru', aspect: 0.4, draw: (x, s) => {
    const C: Shape = (q) => { q.moveTo(-s * 0.46, 0); q.quadraticCurveTo(-s * 0.4, -s * 0.12, 0, -s * 0.1); q.quadraticCurveTo(s * 0.4, -s * 0.12, s * 0.46, 0); q.quadraticCurveTo(s * 0.4, s * 0.12, 0, s * 0.1); q.quadraticCurveTo(-s * 0.4, s * 0.12, -s * 0.46, 0); q.closePath(); };
    metal(x, C, s, 'silver'); const rng = mulberry32(9);
    const tones = [TONES.pink, TONES.sky, TONES.lilac, TONES.mint, TONES.gold];
    for (let i = 0; i < 7; i++) rhinestone(x, -s * 0.33 + i * s * 0.11, 0, s * 0.04, tones[i % tones.length], rng);
  } },
  { id: 'tamaEgg', name: 'Virtual pet egg', cat: 'gyaru', aspect: 1, draw: (x, s) => {
    const E = ellipse(s * 0.32, s * 0.38, 0, s * 0.04); glitter(x, E, TONES.lilac, s, 17, ['#ffffff', '#a6f0ff', '#ffd1f3']);
    fillShape(x, rrect(s * 0.32, s * 0.26, s * 0.05, 0, -s * 0.02), '#2a1e3a');
    fillShape(x, rrect(s * 0.27, s * 0.21, s * 0.03, 0, -s * 0.02), '#c9f5d8');
    x.save(); x.fillStyle = '#2a3a2a'; const px = s * 0.018; [[0, 0], [1, 0], [2, 0], [-1, 1], [3, 1], [-1, 2], [1, 2], [3, 2], [0, 3], [1, 3], [2, 3]].forEach(([i, j]) => x.fillRect(-s * 0.04 + i * px, -s * 0.08 + j * px, px, px)); x.restore();
    for (const d of [-1, 0, 1]) puffy(x, circle(s * 0.04, d * s * 0.1, s * 0.22), TONES.hot, s * 0.2);
    x.save(); x.strokeStyle = '#c9cdd8'; x.lineWidth = s * 0.02; x.beginPath(); x.arc(0, -s * 0.38, s * 0.05, 0, 7); x.stroke(); x.restore();
  } },
  /* ---------------- Hand-drawn doodles ---------------- */
  { id: 'dHeart', name: 'Doodle heart', cat: 'doodle', draw: (x, s) => penDoodle(x, s, (q) => { heartPoints(s * 0.8, s * 0.72, 60).forEach(([a, b], i) => (i ? q.lineTo(a + Math.sin(i) * s * 0.008, b) : q.moveTo(a, b))); q.lineTo(heartPoints(s * 0.8, s * 0.72, 60)[3][0], heartPoints(s * 0.8, s * 0.72, 60)[3][1]); }) },
  { id: 'dStar', name: 'Doodle star', cat: 'doodle', draw: (x, s) => penDoodle(x, s, (q) => { for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * (Math.PI * 4) / 5; const p = [Math.cos(a) * s * 0.4, Math.sin(a) * s * 0.4]; if (i) q.lineTo(p[0], p[1]); else q.moveTo(p[0], p[1]); } }, '#ffffff', '#ffcc33') },
  { id: 'dCrown', name: 'Doodle crown', cat: 'doodle', aspect: 0.7, draw: (x, s) => penDoodle(x, s, (q) => { q.moveTo(-s * 0.36, s * 0.18); q.lineTo(-s * 0.4, -s * 0.2); q.lineTo(-s * 0.18, 0); q.lineTo(0, -s * 0.28); q.lineTo(s * 0.18, 0); q.lineTo(s * 0.4, -s * 0.2); q.lineTo(s * 0.36, s * 0.18); q.closePath(); }) },
  { id: 'dKira', name: 'Kira-kira marks', cat: 'doodle', draw: (x, s) => penDoodle(x, s, (q) => {
    for (const [cx, cy, r] of [[-0.15, -0.1, 0.24], [0.22, 0.18, 0.15], [0.24, -0.26, 0.1]] as const) { q.moveTo(cx * s, (cy - r) * s); q.lineTo(cx * s, (cy + r) * s); q.moveTo((cx - r) * s, cy * s); q.lineTo((cx + r) * s, cy * s); }
  }, '#ffffff', '#ff2e93') },
  { id: 'dLove', name: 'LOVE scribble', cat: 'doodle', aspect: 0.5, draw: (x, s) => {
    x.save(); x.font = `${s * 0.3}px "Hachi Maru Pop", cursive`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.shadowColor = '#ff2e93'; x.shadowBlur = s * 0.04; x.strokeStyle = '#ff2e93'; x.lineWidth = s * 0.06; x.strokeText('LOVE', 0, 0); x.shadowBlur = 0; x.fillStyle = '#fff'; x.fillText('LOVE', 0, 0); x.restore();
    penDoodle(x, s, (q) => { q.moveTo(-s * 0.4, s * 0.2); q.quadraticCurveTo(0, s * 0.3, s * 0.42, s * 0.16); });
  } },
  /* ---------------- added: jewelry, lace, seasonal ---------------- */
  { id: 'diamond', name: 'Brilliant diamond', cat: 'sparkle', draw: (x, s) => {
    const D: Shape = (q) => { q.moveTo(-s * 0.44, -s * 0.12); q.lineTo(-s * 0.26, -s * 0.34); q.lineTo(s * 0.26, -s * 0.34); q.lineTo(s * 0.44, -s * 0.12); q.lineTo(0, s * 0.42); q.closePath(); };
    dropShadow(x, D, s); const g = x.createLinearGradient(-s * 0.4, -s * 0.4, s * 0.4, s * 0.4); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#d6f4ff'); g.addColorStop(0.7, '#ffd1ef'); g.addColorStop(1, '#bfe2ff');
    fillShape(x, D, g);
    const facet = (pts: number[][], a: number) => { x.beginPath(); pts.forEach(([u, v], i) => (i ? x.lineTo(u * s, v * s) : x.moveTo(u * s, v * s))); x.closePath(); x.fillStyle = `rgba(${a > 0 ? '255,255,255' : '90,120,180'},${Math.abs(a)})`; x.fill(); x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = s * 0.008; x.stroke(); };
    facet([[-0.44, -0.12], [-0.26, -0.34], [-0.12, -0.12]], 0.5); facet([[-0.12, -0.12], [-0.26, -0.34], [0, -0.34]], -0.15); facet([[0, -0.34], [0.26, -0.34], [0.12, -0.12]], 0.35);
    facet([[0.12, -0.12], [0.26, -0.34], [0.44, -0.12]], -0.2); facet([[-0.12, -0.12], [0, -0.34], [0.12, -0.12]], 0.6);
    facet([[-0.44, -0.12], [-0.12, -0.12], [0, 0.42]], -0.12); facet([[-0.12, -0.12], [0.12, -0.12], [0, 0.42]], 0.4); facet([[0.12, -0.12], [0.44, -0.12], [0, 0.42]], -0.25);
    twinkle(x, s * 0.22, -s * 0.3, s * 0.14); twinkle(x, -s * 0.3, -s * 0.05, s * 0.08); glint(x, -s * 0.1, -s * 0.24, s * 0.03);
  } },
  { id: 'heartNecklace', name: 'Heart necklace', cat: 'gyaru', draw: (x, s) => {
    x.save(); x.strokeStyle = '#c9cdd8'; x.lineWidth = s * 0.018; x.setLineDash([s * 0.025, s * 0.012]);
    x.beginPath(); x.moveTo(-s * 0.44, -s * 0.4); x.quadraticCurveTo(-s * 0.3, s * 0.08, 0, s * 0.02); x.quadraticCurveTo(s * 0.3, s * 0.08, s * 0.44, -s * 0.4); x.stroke(); x.restore();
    metal(x, heart(s * 0.4, s * 0.36, 0, s * 0.22), s * 0.5, 'silver'); rhinestone(x, 0, s * 0.2, s * 0.08, TONES.pink);
    for (const d of [-1, 1]) rhinestone(x, d * s * 0.22, -s * 0.02, s * 0.03, TONES.white);
  } },
  { id: 'laceHeart', name: 'Lace doily heart', cat: 'angel', draw: (x, s) => {
    const pts = heartPoints(s * 0.9, s * 0.82, 120);
    x.save(); x.shadowColor = 'rgba(200,60,130,.3)'; x.shadowBlur = s * 0.04; x.fillStyle = '#fff';
    for (const [a, b] of pts) { x.beginPath(); x.arc(a, b + s * 0.02, s * 0.045, 0, 7); x.fill(); } x.restore();
    fillShape(x, heart(s * 0.9, s * 0.82, 0, s * 0.02), '#ffffff');
    x.fillStyle = '#ffd1e8'; for (const [a, b] of heartPoints(s * 0.74, s * 0.66, 40)) { x.beginPath(); x.arc(a, b + s * 0.02, s * 0.018, 0, 7); x.fill(); }
    puffy(x, heart(s * 0.42, s * 0.38, 0, s * 0.03), TONES.pink, s * 0.5);
  } },
  { id: 'giftBox', name: 'Present', cat: 'seasonal', draw: (x, s) => {
    puffy(x, rrect(s * 0.72, s * 0.5, s * 0.06, 0, s * 0.16), TONES.pink, s, { flat: true });
    puffy(x, rrect(s * 0.8, s * 0.16, s * 0.05, 0, -s * 0.12), TONES.hot, s, { flat: true });
    satin(x, rrect(s * 0.13, s * 0.66, s * 0.02, 0, s * 0.08), TONES.white, -s * 0.06, 0, s * 0.06, 0, s);
    x.save(); x.translate(0, -s * 0.26); x.scale(0.6, 0.6); bow(x, s, TONES.white, 'gem'); x.restore();
  } },
  { id: 'snowflake', name: 'Ice snowflake', cat: 'seasonal', draw: (x, s) => {
    const arm: Shape = (q) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const c = Math.cos(a), n = Math.sin(a); const P = (u: number, v: number) => [u * c - v * n, u * n + v * c];
      const pts = [P(0, -0.03), P(0.44, -0.03), P(0.46, 0), P(0.44, 0.03), P(0, 0.03)].map(([u, v]) => [u * s, v * s]); q.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(([u, v]) => q.lineTo(u, v)); q.closePath();
      for (const k of [0.22, 0.32]) { const b = [P(k, 0), P(k + 0.1, -0.1), P(k + 0.12, -0.08), P(k + 0.03, 0.01), P(k + 0.12, 0.08), P(k + 0.1, 0.1)].map(([u, v]) => [u * s, v * s]); q.moveTo(b[0][0], b[0][1]); b.slice(1).forEach(([u, v]) => q.lineTo(u, v)); q.closePath(); } } };
    glass(x, union(arm, circle(s * 0.09)), TONES.sky, s); twinkle(x, s * 0.2, -s * 0.24, s * 0.08);
  } },
  { id: 'candyCane', name: 'Candy cane', cat: 'seasonal', aspect: 1, draw: (x, s) => {
    x.save(); x.rotate(0.3); x.lineCap = 'round';
    const path = () => { x.beginPath(); x.moveTo(0, s * 0.44); x.lineTo(0, -s * 0.2); x.arc(-s * 0.14, -s * 0.2, s * 0.14, 0, Math.PI, true); };
    x.shadowColor = 'rgba(100,0,40,.35)'; x.shadowBlur = s * 0.05; x.shadowOffsetY = s * 0.02; x.strokeStyle = '#fff'; x.lineWidth = s * 0.14; path(); x.stroke(); x.shadowColor = 'transparent';
    x.strokeStyle = '#ff2e5e'; x.lineWidth = s * 0.14; x.setLineDash([s * 0.06, s * 0.07]); path(); x.stroke(); x.setLineDash([]);
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = s * 0.03; x.beginPath(); x.moveTo(-s * 0.035, s * 0.42); x.lineTo(-s * 0.035, -s * 0.2); x.stroke(); x.restore();
  } },
  { id: 'pumpkin', name: 'Cute pumpkin', cat: 'seasonal', draw: (x, s) => {
    const P = union(ellipse(s * 0.2, s * 0.3, -s * 0.18, s * 0.06), ellipse(s * 0.2, s * 0.3, s * 0.18, s * 0.06), ellipse(s * 0.24, s * 0.32, 0, s * 0.06));
    puffy(x, P, { light: '#ffd3a0', base: '#ff9a3c', dark: '#c45a00' }, s);
    fillShape(x, rrect(s * 0.08, s * 0.14, s * 0.03, 0, -s * 0.3), '#4f8a3a');
    fillShape(x, union(heart(s * 0.08, s * 0.07, -s * 0.1, 0), heart(s * 0.08, s * 0.07, s * 0.1, 0)), '#5a2a10');
    fillShape(x, union(ellipse(s * 0.04, s * 0.022, -s * 0.18, s * 0.1), ellipse(s * 0.04, s * 0.022, s * 0.18, s * 0.1)), 'rgba(255,90,140,.6)');
    x.save(); x.strokeStyle = '#5a2a10'; x.lineWidth = s * 0.018; x.lineCap = 'round'; x.beginPath(); x.arc(0, s * 0.1, s * 0.05, 0.3, Math.PI - 0.3); x.stroke(); x.restore();
  } },
  { id: 'cake', name: 'Strawberry cake', cat: 'seasonal', draw: (x, s) => {
    const slice: Shape = (q) => { q.moveTo(-s * 0.42, -s * 0.02); q.lineTo(s * 0.38, -s * 0.2); q.lineTo(s * 0.38, s * 0.2); q.lineTo(-s * 0.42, s * 0.36); q.closePath(); };
    puffy(x, slice, { light: '#fffaf0', base: '#ffe9c9', dark: '#d9b48a' }, s, { flat: true });
    satin(x, (q) => { q.moveTo(-s * 0.42, s * 0.12); q.lineTo(s * 0.38, -s * 0.02); q.lineTo(s * 0.38, s * 0.06); q.lineTo(-s * 0.42, s * 0.2); q.closePath(); }, TONES.pink, 0, -s * 0.1, 0, s * 0.2, s);
    puffy(x, (q) => { q.moveTo(-s * 0.44, -s * 0.04); q.quadraticCurveTo(0, -s * 0.3, s * 0.4, -s * 0.22); q.lineTo(s * 0.4, -s * 0.14); q.quadraticCurveTo(0, -s * 0.12, -s * 0.44, s * 0.04); q.closePath(); }, TONES.white, s * 0.6);
    glass(x, heart(s * 0.24, s * 0.26, s * 0.02, -s * 0.28), TONES.red, s * 0.4);
    fillShape(x, petal(s * 0.12, s * 0.04, -1.6, 0), '#4fbf5f');
  } },
  { id: 'balloonHeart', name: 'Heart balloon', cat: 'seasonal', aspect: 1, draw: (x, s) => {
    x.save(); x.strokeStyle = '#c9cdd8'; x.lineWidth = s * 0.012; x.beginPath(); x.moveTo(0, s * 0.2); x.bezierCurveTo(s * 0.08, s * 0.3, -s * 0.08, s * 0.38, s * 0.02, s * 0.48); x.stroke(); x.restore();
    metal(x, heart(s * 0.66, s * 0.6, 0, -s * 0.1), s, 'rose');
    specular(x, heart(s * 0.66, s * 0.6, 0, -s * 0.1), -s * 0.14, -s * 0.24, s * 0.12, s * 0.05, -0.6, 0.9);
  } },
  { id: 'watermelon', name: 'Watermelon', cat: 'seasonal', aspect: 0.7, draw: (x, s) => {
    const W: Shape = (q) => { q.moveTo(-s * 0.46, -s * 0.08); q.arc(0, -s * 0.08, s * 0.46, Math.PI, 0, true); q.closePath(); };
    puffy(x, W, { light: '#b8f5a8', base: '#4fbf5f', dark: '#1f7a2e' }, s, { flat: true });
    puffy(x, (q) => { q.moveTo(-s * 0.38, -s * 0.08); q.arc(0, -s * 0.08, s * 0.38, Math.PI, 0, true); q.closePath(); }, { light: '#ffb0c0', base: '#ff4f6e', dark: '#c4002a' }, s);
    x.fillStyle = '#2a1414'; for (const [u, v] of [[-0.18, 0.02], [0, 0.1], [0.18, 0.02], [-0.08, 0.16], [0.09, 0.17]]) { x.beginPath(); x.ellipse(u * s, v * s, s * 0.018, s * 0.03, 0, 0, 7); x.fill(); }
  } },
  { id: 'chocoBox', name: 'Valentine chocolate', cat: 'seasonal', draw: (x, s) => {
    metal(x, heart(s * 0.92, s * 0.84), s, 'rose');
    const rng = mulberry32(6);
    for (const [u, v] of [[-0.2, -0.12], [0.2, -0.12], [0, 0.08], [-0.16, 0.08], [0.16, 0.08], [0, -0.12], [0, 0.24]]) {
      if (u === -0.16 || u === 0.16) continue;
      puffy(x, heart(s * 0.18, s * 0.17, u * s, v * s), rng() < 0.5 ? { light: '#c98a5e', base: '#6e3a1e', dark: '#2a1208' } : TONES.pink, s * 0.25, { flat: true });
    }
    x.save(); x.translate(s * 0.26, -s * 0.28); x.scale(0.32, 0.32); bow(x, s, TONES.hot, 'knot'); x.restore();
  } },
];
export const STICKER_MAP = Object.fromEntries(STICKERS.map((d) => [d.id, d])) as Record<string, StickerDef>;

/** Render a sticker at (about) the pixel size it will be displayed at. Cached per size bucket. */
const cache = new Map<string, HTMLCanvasElement>();
export function stickerImage(id: string, px: number): HTMLCanvasElement {
  const size = Math.max(48, Math.min(1400, Math.ceil(px / 48) * 48));
  const key = `${id}@${size}`; const hit = cache.get(key); if (hit) return hit;
  const def = STICKER_MAP[id] ?? STICKERS[0];
  const W = size * 1.32; const c = mk(W, W), x = ctx2d(c);
  x.translate(W / 2, W / 2); def.draw(x, size);
  cache.set(key, c); return c;
}
export const stickerBox = (id: string, size: number) => { const a = STICKER_MAP[id]?.aspect ?? 1; return { w: size * 1.0, h: size * Math.max(0.5, a) }; };
