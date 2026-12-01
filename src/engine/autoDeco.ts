// Composed (not random-scatter) automatic gyaru decoration.
// Each panel gets a different composition template; seed changes the arrangement.
import { type Rng, mulberry32, shuffle, pick, jit, deg, todayStr } from './util';
import { makeDoodle, type DoodleKind } from './doodle';
import { THEMES, type Theme, type PenStyle } from './themes';
import { getLayout } from './layouts';
import type { Deco, LayoutId, Panel, ThemeId, TextDeco } from './types';

let n = 0; export const uid = () => `d${Date.now().toString(36)}${(n++).toString(36)}`;

type Place = (u: number, v: number) => { x: number; y: number };
function placer(p: Panel): Place {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, r = deg(p.rot), c = Math.cos(r), s = Math.sin(r);
  return (u, v) => { const lx = (u - 0.5) * p.w, ly = (v - 0.5) * p.h; return { x: cx + lx * c - ly * s, y: cy + lx * s + ly * c }; };
}

interface Ctx { p: Panel; at: Place; rng: Rng; T: Theme; base: number; used: Set<string>; out: Deco[]; caption: string; note: string; pen: PenStyle }

function sticker(c: Ctx, id: string, u: number, v: number, size: number, rot = 0) {
  const { x, y } = c.at(u + jit(c.rng, 0.02), v + jit(c.rng, 0.02));
  c.out.push({ id: uid(), kind: 'sticker', sticker: id, x, y, rot: c.p.rot + rot + jit(c.rng, 8), scale: 1, size: c.base * size * (0.9 + c.rng() * 0.2), auto: true });
}
function text(c: Ctx, t: string, u: number, v: number, size: number, rot: number, st: PenStyle) {
  const { x, y } = c.at(u + jit(c.rng, 0.02), v + jit(c.rng, 0.015));
  const d: TextDeco = { id: uid(), kind: 'text', text: t, style: st.style, fill: st.fill, line: st.line, glow: st.glow, x, y, rot: c.p.rot + rot + jit(c.rng, 4), scale: 1, size: c.base * size, auto: true };
  c.out.push(d);
}
function doodle(c: Ctx, kind: DoodleKind, u: number, v: number, w: number, h: number, rot = 0, alt = false) {
  const { x, y } = c.at(u, v); const W = c.p.w * w, H = c.p.h * h; const col = alt ? c.T.doodleAlt : c.T.doodle;
  c.out.push({ id: uid(), kind: 'doodle', strokes: makeDoodle(kind, W, H, c.rng), color: col.color, glow: col.glow, width: Math.max(4, c.base * 0.018), w: W, h: H, x, y, rot: c.p.rot + rot + jit(c.rng, 3), scale: 1, auto: true });
}
const freshSticker = (c: Ctx, pool: string[] = c.T.stickers) => { const left = pool.filter((s) => !c.used.has(s)); const s = pick(left.length ? left : pool, c.rng); c.used.add(s); return s; };

function edgeSpot(rng: Rng): [number, number] {
  for (let k = 0; k < 20; k++) {
    const u = 0.06 + rng() * 0.88, v = 0.06 + rng() * 0.88;
    const fx = (u - 0.5) / 0.3, fy = (v - 0.47) / 0.3; // keep out of the face ellipse
    if (fx * fx + fy * fy > 1 && (v > 0.22 || u < 0.15 || u > 0.85)) return [u, v];
  }
  return [0.08, 0.6];
}

const TEMPLATES: ((c: Ctx) => void)[] = [
  // A: caption top-left tilted + underline + bottom-right cluster + sparkle marks
  (c) => {
    text(c, c.caption, 0.33, 0.11, 0.15, -8, c.pen);
    doodle(c, 'underline', 0.33, 0.2, 0.42, 0.04, -6);
    sticker(c, freshSticker(c, c.T.hero), 0.8, 0.83, 0.3, 10);
    sticker(c, freshSticker(c), 0.6, 0.93, 0.15, -12);
    sticker(c, freshSticker(c), 0.94, 0.62, 0.13, 8);
    doodle(c, 'sparkles', 0.12, 0.55, 0.16, 0.14);
  },
  // B: heart drawn round the faces + bubble caption at the bottom + corner sparkles
  (c) => {
    doodle(c, 'heart', 0.5, 0.48, 0.74, 0.66);
    text(c, c.caption, 0.5, 0.9, 0.16, 3, c.T.pens[1]);
    sticker(c, freshSticker(c), 0.86, 0.12, 0.17, 12);
    doodle(c, 'sparkles', 0.12, 0.12, 0.18, 0.12);
    doodle(c, 'sparkles', 0.9, 0.72, 0.14, 0.12);
  },
  // C: arrow + handwritten note pointing at someone, sticker column on the other side
  (c) => {
    const left = c.rng() < 0.5; const nu = left ? 0.22 : 0.78;
    text(c, c.note, nu, 0.1, 0.1, left ? -6 : 6, c.T.pens[0]);
    doodle(c, 'arrow', left ? 0.3 : 0.7, 0.25, 0.18, 0.12, left ? 10 : 170);
    const su = left ? 0.9 : 0.1;
    sticker(c, freshSticker(c, c.T.hero), su, 0.32, 0.2, 8);
    sticker(c, freshSticker(c), su, 0.58, 0.13, -10);
    sticker(c, freshSticker(c), su - (left ? 0.03 : -0.03), 0.8, 0.17, 6);
    text(c, c.caption, left ? 0.4 : 0.6, 0.9, 0.13, left ? 5 : -5, c.T.pens[3]);
  },
  // D: date stamp + speech bubble + scattered doodle stars/hearts + one big sticker
  (c) => {
    text(c, todayStr(), 0.68, 0.92, 0.075, -3, c.T.dateStyle);
    doodle(c, 'speech', 0.24, 0.12, 0.34, 0.15, -4);
    text(c, c.caption, 0.24, 0.115, 0.085, -4, c.T.pens[2]);
    doodle(c, 'star', 0.9, 0.18, 0.09, 0.08, 10, true);
    doodle(c, 'hearts', 0.1, 0.7, 0.14, 0.1, -10);
    doodle(c, 'swirl', 0.9, 0.48, 0.08, 0.06);
    sticker(c, freshSticker(c, c.T.hero), 0.15, 0.88, 0.28, -10);
  },
];

export function autoDecorate(theme: ThemeId, layout: LayoutId, seed: number, names = ''): Deco[] {
  const T = THEMES[theme], L = getLayout(layout), rng = mulberry32(seed);
  const out: Deco[] = []; const used = new Set<string>();
  const caps = shuffle(T.captions, rng), notes = shuffle(T.notes, rng), order = shuffle([0, 1, 2, 3], rng);
  L.panels.forEach((p, i) => {
    const base = Math.min(p.w, p.h);
    const c: Ctx = { p, at: placer(p), rng, T, base, used, out, caption: caps[i % caps.length], note: notes[i % notes.length], pen: T.pens[i % T.pens.length] };
    if (p.shape === 'heart') { // heart panels: lighter touch, frame already busy
      text(c, c.caption, 0.5, 0.86, 0.14, -4, T.pens[1]);
      sticker(c, freshSticker(c, T.hero), 0.86, 0.14, 0.22, 12);
      doodle(c, 'sparkles', 0.14, 0.2, 0.18, 0.14);
    } else TEMPLATES[order[i]](c);
    // small fillers along the edges (never over the face zone) for that dense hand-decorated feel
    const fillers = T.fillers;
    for (let k = 0; k < 2; k++) {
      const [u, v] = edgeSpot(rng); sticker(c, pick(fillers, rng), u, v, 0.08 + rng() * 0.04, jit(rng, 20));
    }
    const [u, v] = edgeSpot(rng); doodle(c, rng() < 0.5 ? 'star' : 'hearts', u, v, 0.09, 0.07, jit(rng, 15), rng() < 0.4);
  });
  // 1–2 stickers that cross panel edges (real sheets do this)
  for (let k = 0; k < 2; k++) {
    const p = L.panels[Math.floor(rng() * L.panels.length)], at = placer(p);
    const { x, y } = at(rng() < 0.5 ? -0.02 : 1.02, 0.2 + rng() * 0.6);
    out.push({ id: uid(), kind: 'sticker', sticker: pick(T.hero, rng), x, y, rot: jit(rng, 18), scale: 1, size: Math.min(p.w, p.h) * 0.2, auto: true });
  }
  // decorate round the logo block
  const lg = L.logo, lp: Panel = { ...lg, shape: 'rect' }, at = placer(lp), base = Math.min(lg.w, lg.h);
  const lc: Ctx = { p: lp, at, rng, T, base, used, out, caption: '', note: '', pen: T.pens[0] };
  sticker(lc, freshSticker(lc, T.hero), 0.08, 0.2, 0.32, -14);
  sticker(lc, freshSticker(lc), 0.93, 0.78, 0.26, 12);
  doodle(lc, 'sparkles', 0.92, 0.15, 0.14, 0.24);
  if (names.trim()) { if (layout === 'collage') text(lc, names.trim() + '♡', 0.5, 0.88, 0.1, -2, T.pens[2]); else text(lc, names.trim() + '♡', 0.74, 0.8, 0.14, -3, T.pens[2]); }
  return out;
}
