// Material layer system for deco stickers.
// A Shape adds sub-paths to the current path (no beginPath), so it can be filled, clipped,
// inner-shadowed and stroked by the same helpers. Every material = base fill + inner shadow
// + rim light + specular highlight, which is what makes a sticker read as a physical object.
import { type Ctx, type Rng, mulberry32 } from './util';

export type Shape = (x: Ctx) => void;
export interface Tone { light: string; base: string; dark: string }

export const TONES = {
  pink: { light: '#ffd6ea', base: '#ff6fb5', dark: '#c4005f' },
  hot: { light: '#ff9fcf', base: '#ff2e93', dark: '#99004a' },
  baby: { light: '#fff0f7', base: '#ffc2df', dark: '#e37fb0' },
  red: { light: '#ff9aa8', base: '#f01848', dark: '#7a0018' },
  lilac: { light: '#f1e6ff', base: '#c9a7ff', dark: '#7a4fc2' },
  sky: { light: '#e3f7ff', base: '#8fd8ff', dark: '#3d8fc2' },
  gold: { light: '#fff6c4', base: '#ffcc33', dark: '#a86f00' },
  mint: { light: '#e6fff6', base: '#8ff0cf', dark: '#2fa07c' },
  black: { light: '#6a5a66', base: '#2a1e26', dark: '#050204' },
  white: { light: '#ffffff', base: '#fdf5fa', dark: '#d9b8cb' },
  brown: { light: '#f2c79c', base: '#c98a54', dark: '#7a4a22' },
} satisfies Record<string, Tone>;

export function fillShape(x: Ctx, shape: Shape, style: string | CanvasGradient | CanvasPattern) { x.beginPath(); shape(x); x.fillStyle = style; x.fill(); }
export function clipTo(x: Ctx, shape: Shape, draw: () => void) { x.save(); x.beginPath(); shape(x); x.clip(); draw(); x.restore(); }

/** Shadow cast inside the shape. Uses an inverted mask so overlapping sub-paths (unions) work. */
export function innerShadow(x: Ctx, shape: Shape, color: string, blur: number, ox: number, oy: number) {
  const m = x.getTransform(), k = Math.hypot(m.a, m.b), W = x.canvas.width, H = x.canvas.height;
  const inv = document.createElement('canvas'); inv.width = W; inv.height = H; const ix = inv.getContext('2d')!;
  ix.fillStyle = '#000'; ix.fillRect(0, 0, W, H); ix.setTransform(m); ix.globalCompositeOperation = 'destination-out'; ix.beginPath(); shape(ix); ix.fill();
  x.save(); x.beginPath(); shape(x); x.clip(); x.setTransform(1, 0, 0, 1, 0, 0);
  x.shadowColor = color; x.shadowBlur = blur * k; x.shadowOffsetX = ox * k; x.shadowOffsetY = oy * k; x.drawImage(inv, 0, 0);
  x.restore();
}
/** Soft cast shadow under an object — shadow only, nothing left under see-through materials. */
export function dropShadow(x: Ctx, shape: Shape, s: number, color = 'rgba(70,0,35,.38)') {
  const m = x.getTransform(), k = Math.hypot(m.a, m.b), D = 20000;
  x.save(); x.setTransform(m.a, m.b, m.c, m.d, m.e - D, m.f);
  x.shadowColor = color; x.shadowBlur = s * 0.06 * k; x.shadowOffsetX = D; x.shadowOffsetY = s * 0.03 * k; fillShape(x, shape, '#000'); x.restore();
}
export function specular(x: Ctx, shape: Shape, cx: number, cy: number, rx: number, ry: number, rot = -0.5, a = 0.85) {
  clipTo(x, shape, () => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(255,255,255,${a * 0.35})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(1, ry / rx); x.translate(-cx, -cy);
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rx, 0, Math.PI * 2); x.fill(); x.restore();
  });
}
export function glint(x: Ctx, cx: number, cy: number, r: number) {
  x.save(); x.fillStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = r * 1.5;
  x.beginPath(); x.ellipse(cx, cy, r, r * 0.65, -0.6, 0, Math.PI * 2); x.fill(); x.restore();
}
export function twinkle(x: Ctx, cx: number, cy: number, r: number, color = '#fff') {
  x.save(); x.translate(cx, cy); x.fillStyle = color; x.shadowColor = color; x.shadowBlur = r * 0.8;
  x.beginPath(); x.moveTo(0, -r); x.quadraticCurveTo(r * 0.08, -r * 0.08, r, 0); x.quadraticCurveTo(r * 0.08, r * 0.08, 0, r);
  x.quadraticCurveTo(-r * 0.08, r * 0.08, -r, 0); x.quadraticCurveTo(-r * 0.08, -r * 0.08, 0, -r); x.fill(); x.restore();
}

/** Puffy gel / enamel: dome shading, inner shadow at the lower edge, rim light, big soft highlight + sharp glint. */
export function puffy(x: Ctx, shape: Shape, t: Tone, s: number, opt: { hx?: number; hy?: number; flat?: boolean } = {}) {
  const hx = opt.hx ?? -0.18, hy = opt.hy ?? -0.2;
  dropShadow(x, shape, s);
  const g = x.createRadialGradient(s * hx, s * hy, s * 0.02, 0, 0, s * 0.62);
  g.addColorStop(0, t.light); g.addColorStop(0.45, t.base); g.addColorStop(1, t.dark);
  fillShape(x, shape, g);
  innerShadow(x, shape, 'rgba(60,0,30,.55)', s * 0.06, -s * 0.02, -s * 0.035);
  innerShadow(x, shape, 'rgba(255,255,255,.7)', s * 0.03, s * 0.01, s * 0.018);
  if (!opt.flat) specular(x, shape, s * (hx - 0.02), s * (hy - 0.02), s * 0.2, s * 0.11, -0.6, 0.9);
  glint(x, s * (hx - 0.06), s * (hy - 0.06), s * 0.03);
}

/** Transparent candy glass: tinted body, darker rim, light caustic at the far side, crisp reflection. */
export function glass(x: Ctx, shape: Shape, t: Tone, s: number) {
  dropShadow(x, shape, s, 'rgba(120,0,30,.28)');
  const g = x.createRadialGradient(-s * 0.1, -s * 0.12, 0, 0, 0, s * 0.55);
  g.addColorStop(0, t.light); g.addColorStop(0.5, t.base); g.addColorStop(1, t.dark);
  x.save(); x.globalAlpha = 0.88; fillShape(x, shape, g); x.restore();
  innerShadow(x, shape, t.dark, s * 0.05, 0, 0);
  clipTo(x, shape, () => { // caustic: light focused through the glass onto the lower right
    const c = x.createRadialGradient(s * 0.14, s * 0.16, 0, s * 0.14, s * 0.16, s * 0.2);
    c.addColorStop(0, 'rgba(255,240,240,.85)'); c.addColorStop(1, 'rgba(255,240,240,0)'); x.fillStyle = c; x.fillRect(-s, -s, 2 * s, 2 * s);
  });
  specular(x, shape, -s * 0.15, -s * 0.18, s * 0.16, s * 0.07, -0.7, 0.95);
  glint(x, -s * 0.2, -s * 0.2, s * 0.028);
}

/** Polished metal: banded reflection gradient, bevel, sharp glint. */
export function metal(x: Ctx, shape: Shape, s: number, kind: 'silver' | 'gold' | 'rose' = 'silver') {
  const st = {
    silver: ['#ffffff', '#d8dbe6', '#8a8fa3', '#f4f5fa', '#a7acbf', '#5d6275'],
    gold: ['#fffbe0', '#ffd75e', '#b07a00', '#fff1a8', '#d49b0a', '#7a5000'],
    rose: ['#fff0f6', '#ffbcd9', '#c26a92', '#ffe1ee', '#e08fb4', '#8c3b62'],
  }[kind];
  dropShadow(x, shape, s);
  const g = x.createLinearGradient(-s * 0.4, -s * 0.5, s * 0.4, s * 0.5);
  [0, 0.28, 0.46, 0.6, 0.8, 1].forEach((p, i) => g.addColorStop(p, st[i]));
  fillShape(x, shape, g);
  innerShadow(x, shape, 'rgba(0,0,0,.45)', s * 0.04, -s * 0.015, -s * 0.025);
  innerShadow(x, shape, 'rgba(255,255,255,.95)', s * 0.02, s * 0.01, s * 0.015);
  x.save(); x.beginPath(); shape(x); x.strokeStyle = st[5]; x.lineWidth = s * 0.012; x.stroke(); x.restore();
}

/** Glitter fill: base gradient + dense specks + a few twinkles, clipped to the shape. */
export function glitter(x: Ctx, shape: Shape, t: Tone, s: number, seed = 7, colors = ['#ffffff', '#fff3fb', '#ffe0f0']) {
  dropShadow(x, shape, s);
  const g = x.createLinearGradient(0, -s * 0.5, 0, s * 0.5); g.addColorStop(0, t.light); g.addColorStop(0.5, t.base); g.addColorStop(1, t.dark);
  fillShape(x, shape, g);
  const rng = mulberry32(seed);
  clipTo(x, shape, () => {
    for (let i = 0; i < 520; i++) {
      const px = (rng() - 0.5) * s, py = (rng() - 0.5) * s, r = s * (0.004 + rng() * 0.009);
      x.globalAlpha = 0.35 + rng() * 0.65; x.fillStyle = rng() < 0.25 ? t.dark : colors[Math.floor(rng() * colors.length)];
      x.beginPath(); x.rect(px, py, r * 2, r * 2); x.fill();
    }
    x.globalAlpha = 1;
  });
  innerShadow(x, shape, 'rgba(60,0,30,.45)', s * 0.04, -s * 0.015, -s * 0.03);
  specular(x, shape, -s * 0.16, -s * 0.2, s * 0.22, s * 0.08, -0.5, 0.55);
  for (let i = 0; i < 4; i++) twinkle(x, (rng() - 0.5) * s * 0.6, (rng() - 0.5) * s * 0.6, s * (0.03 + rng() * 0.03));
}

/** Satin sheen across a band: dark–light–mid–dark perpendicular to the band direction. */
export function satin(x: Ctx, shape: Shape, t: Tone, x0: number, y0: number, x1: number, y1: number, s: number) {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, t.dark); g.addColorStop(0.3, t.base); g.addColorStop(0.45, t.light); g.addColorStop(0.6, t.base); g.addColorStop(1, t.dark);
  fillShape(x, shape, g);
  innerShadow(x, shape, 'rgba(60,0,30,.4)', s * 0.03, 0, -s * 0.015);
}

/** Faceted rhinestone (octagon cut) with prongs-free bezel. */
export function rhinestone(x: Ctx, cx: number, cy: number, r: number, t: Tone, rng?: Rng) {
  x.save(); x.translate(cx, cy);
  x.fillStyle = '#9aa0b4'; x.beginPath(); x.arc(0, 0, r * 1.12, 0, Math.PI * 2); x.fill();
  const g = x.createRadialGradient(-r * 0.3, -r * 0.35, 0, 0, 0, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, t.light); g.addColorStop(0.7, t.base); g.addColorStop(1, t.dark);
  const oct = (q: number) => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); };
  oct(r); x.fillStyle = g; x.fill();
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = r * 0.06;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; x.beginPath(); x.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); x.stroke(); }
  oct(r * 0.5); x.fillStyle = 'rgba(255,255,255,.35)'; x.fill(); x.stroke();
  x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(-r * 0.32, -r * 0.34, r * 0.16, 0, Math.PI * 2); x.fill();
  x.restore();
  if (!rng || rng() < 0.35) twinkle(x, cx + r * 0.45, cy - r * 0.45, r * 0.7);
}

export function pearlBead(x: Ctx, cx: number, cy: number, r: number) {
  x.save(); x.shadowColor = 'rgba(120,40,80,.35)'; x.shadowBlur = r * 0.5; x.shadowOffsetY = r * 0.25;
  const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#fff4f8'); g.addColorStop(0.8, '#f0d4e6'); g.addColorStop(1, '#c9a3c0');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); x.restore();
  // iridescent edge
  x.save(); x.globalAlpha = 0.35; const ir = x.createLinearGradient(cx - r, cy, cx + r, cy); ir.addColorStop(0, '#bfe6ff'); ir.addColorStop(0.5, 'rgba(255,255,255,0)'); ir.addColorStop(1, '#ffd0ea');
  x.fillStyle = ir; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); x.restore();
  x.fillStyle = '#fff'; x.beginPath(); x.ellipse(cx - r * 0.32, cy - r * 0.38, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2); x.fill();
}

export function holoFill(x: Ctx, x0: number, y0: number, x1: number, y1: number) {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  ['#ffd1f3', '#c8b6ff', '#a6f0ff', '#d4ffd9', '#fff3b0', '#ffc6e6', '#c8b6ff'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c));
  return g;
}
