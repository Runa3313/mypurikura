// Purikura graffiti lettering. Every style is layered: outer outline/glow → inner outline → fill → effects.
import type { Ctx } from './util';
import { mk, ctx2d, mulberry32 } from './util';
import { twinkle, rhinestone as stone, TONES } from './materials';
import type { TextDeco, TextStyle } from './types';

export const TEXT_STYLES: { id: TextStyle; name: string; jp: string; fill: string; line: string; glow?: string }[] = [
  { id: 'puffy', name: 'Puffy jelly', jp: 'ぷるぷる', fill: '#ff4fa3', line: '#c4005f' },
  { id: 'white3d', name: 'White & pink 3D', jp: '白ピンク3D', fill: '#ffffff', line: '#ff2e93' },
  { id: 'chrome', name: 'Silver chrome', jp: 'クローム', fill: '#ff2e93', line: '#2a2030' },
  { id: 'rhinestone', name: 'Rhinestone', jp: 'ストーン', fill: '#ff5fae', line: '#ffffff' },
  { id: 'hand', name: 'Handwritten', jp: '手書き', fill: '#ffffff', line: '#ff2e93', glow: '#ff6fb8' },
  { id: 'neon', name: 'Neon', jp: 'ネオン', fill: '#fff0f8', line: '#ff2e93', glow: '#ff2e93' },
  { id: 'bubble', name: 'Puffy 3D', jp: 'ぷっくり', fill: '#ff6fb5', line: '#99004a' },
  { id: 'glitter', name: 'Glitter', jp: 'ラメ', fill: '#ff2e93', line: '#ffffff' },
  { id: 'marker', name: 'White marker', jp: 'マーカー', fill: '#ffffff', line: '#5a2a40' },
  { id: 'bold', name: 'Black bold', jp: '黒ふち', fill: '#141014', line: '#ff2e93' },
  { id: 'glossy', name: 'Glossy pink', jp: 'つやピンク', fill: '#ff4fa3', line: '#99004a' },
  { id: 'y2k', name: 'Y2K display', jp: 'Y2K', fill: '#ffffff', line: '#141014' },
  { id: 'script', name: 'Gal script', jp: '筆記体', fill: '#ffffff', line: '#ff2e93' },
];
export const FONT: Record<TextStyle, string> = {
  puffy: '"Fredoka", "Mochiy Pop One", sans-serif',
  white3d: '"Fredoka", "Mochiy Pop One", sans-serif',
  chrome: '"Fredoka", "Mochiy Pop One", sans-serif',
  rhinestone: '"Fredoka", "Mochiy Pop One", sans-serif',
  hand: '"Hachi Maru Pop", "Mochiy Pop One", cursive',
  neon: '"Pacifico", "Hachi Maru Pop", cursive',
  bubble: '"Rubik Bubbles", "Mochiy Pop One", sans-serif',
  glitter: '"Rubik Bubbles", "Mochiy Pop One", sans-serif',
  marker: '"Yusei Magic", "Hachi Maru Pop", sans-serif',
  bold: '"Mochiy Pop One", sans-serif',
  glossy: '"Mochiy Pop One", sans-serif',
  y2k: '"Audiowide", "Mochiy Pop One", sans-serif',
  script: '"Pacifico", "Hachi Maru Pop", cursive',
};
const WEIGHT: Partial<Record<TextStyle, string>> = { puffy: '700 ', white3d: '700 ', chrome: '700 ', rhinestone: '700 ' };
export const fontOf = (style: TextStyle, size: number) => `${WEIGHT[style] ?? ''}${size}px ${FONT[style]}`;
const PAD: Record<TextStyle, number> = { puffy: 0.55, white3d: 0.55, chrome: 0.5, rhinestone: 0.5, hand: 0.35, neon: 0.55, bubble: 0.5, glitter: 0.45, marker: 0.2, bold: 0.45, glossy: 0.4, y2k: 0.45, script: 0.3 };

const scratch = ctx2d(mk(4, 4));
export function measureText(t: Pick<TextDeco, 'text' | 'style' | 'size'>) {
  scratch.font = fontOf(t.style, t.size);
  const w = scratch.measureText(t.text).width, pad = t.size * PAD[t.style];
  return { w: w + pad * 2, h: t.size * 1.35 + pad };
}

function mixHex(c: string, to: [number, number, number], a: number) {
  const m = /^#([0-9a-f]{6})$/i.exec(c); if (!m) return c; const n = parseInt(m[1], 16);
  const v = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((q, i) => Math.round(q + (to[i] - q) * a));
  return `rgb(${v.join(',')})`;
}
const lighten = (c: string, a = 0.55) => mixHex(c, [255, 255, 255], a);
const darken = (c: string, a = 0.4) => mixHex(c, [50, 0, 25], a);

/** Fill-only layer drawn offscreen so gloss / glitter / holo can be clipped to the letters. */
function fillLayer(x: Ctx, t: TextDeco, y: number, paint: (o: Ctx, w: number, s: number) => void) {
  const s = t.size, m = measureText(t), W = Math.ceil(m.w + s), H = Math.ceil(m.h + s);
  const k = Math.hypot(x.getTransform().a, x.getTransform().b) || 1; // render at device resolution
  const off = mk(W * k, H * k), o = ctx2d(off); o.scale(k, k);
  o.font = x.font; o.textAlign = 'center'; o.textBaseline = 'middle'; o.translate(W / 2, H / 2);
  o.fillStyle = '#000'; o.fillText(t.text, 0, y);
  o.globalCompositeOperation = 'source-atop'; paint(o, m.w, s); o.globalCompositeOperation = 'source-over';
  x.drawImage(off, -W / 2, -H / 2, W, H);
}

/** Draws text centred on 0,0 in the current transform. */
export function drawText(x: Ctx, t: TextDeco) {
  const s = t.size, ow = t.ow ?? 1, y = s * 0.04;
  x.save(); x.font = fontOf(t.style, s); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.miterLimit = 2;
  const stroke = (color: string, w: number, glow?: string, blur = 0) => { x.save(); if (glow) { x.shadowColor = glow; x.shadowBlur = blur; } x.strokeStyle = color; x.lineWidth = w; x.strokeText(t.text, 0, y); x.restore(); };
  switch (t.style) {
    case 'white3d': {
      const depth = Math.round(s * 0.1);
      x.save(); x.strokeStyle = t.line; x.fillStyle = t.line; x.lineWidth = s * 0.34 * ow;
      for (let d = depth; d > 0; d -= Math.max(1, depth / 10)) { x.strokeText(t.text, d * 0.2, y + d); x.fillText(t.text, d * 0.2, y + d); }
      x.restore();
      stroke(t.line, s * 0.34 * ow, 'rgba(255,46,147,.55)', s * 0.3);
      stroke('#ffd1e8', s * 0.18 * ow);
      fillLayer(x, t, y, (o, w, S) => {
        const g = o.createLinearGradient(0, -S * 0.5, 0, S * 0.5); g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#fff4fa'); g.addColorStop(1, '#ffc2df');
        o.fillStyle = g; o.fillRect(-w, -S, w * 2, S * 2);
        o.fillStyle = 'rgba(255,190,225,.6)'; o.fillRect(-w, S * 0.18, w * 2, S * 0.4);
      });
      { const m = measureText(t); twinkle(x, m.w * 0.37, -s * 0.34, s * 0.15); }
      break;
    }
    case 'chrome': {
      const depth = Math.round(s * 0.06);
      x.save(); x.strokeStyle = '#4a3a52'; x.fillStyle = '#4a3a52'; x.lineWidth = s * 0.36 * ow;
      for (let d = depth; d > 0; d -= Math.max(1, depth / 8)) { x.strokeText(t.text, 0, y + d); x.fillText(t.text, 0, y + d); }
      x.restore();
      stroke(t.line, s * 0.36 * ow, 'rgba(255,46,147,.5)', s * 0.25);
      stroke(t.fill, s * 0.24 * ow);
      stroke('#ffffff', s * 0.1 * ow);
      fillLayer(x, t, y, (o, w, S) => {
        const g = o.createLinearGradient(0, -S * 0.5, 0, S * 0.5);
        [['#ffffff', 0], ['#e4e7ef', 0.25], ['#8d93a8', 0.48], ['#3d4252', 0.5], ['#c9cdd8', 0.62], ['#ffffff', 0.85], ['#aeb3c4', 1]].forEach(([c, p]) => g.addColorStop(p as number, c as string));
        o.fillStyle = g; o.fillRect(-w, -S, w * 2, S * 2);
      });
      { const m = measureText(t); twinkle(x, m.w * 0.36, -s * 0.34, s * 0.2); twinkle(x, -m.w * 0.38, s * 0.1, s * 0.12); }
      break;
    }
    case 'rhinestone': {
      stroke('#c9cdd8', s * 0.4 * ow, 'rgba(60,0,30,.35)', s * 0.18);
      stroke('#ffffff', s * 0.26 * ow);
      fillLayer(x, t, y, (o, w, S) => {
        o.fillStyle = '#9aa0b4'; o.fillRect(-w, -S, w * 2, S * 2);
        const r = S * 0.075, tone = { light: '#ffffff', base: t.fill, dark: '#a0004f' }, rr = mulberry32(5);
        for (let yy = -S * 0.6; yy < S * 0.6; yy += r * 1.9) for (let xx = -w * 0.6; xx < w * 0.6; xx += r * 1.9) stone(o, xx + ((Math.round(yy / r) % 2) ? r : 0), yy, r * 0.95, Math.abs(xx + yy) % 7 < 1 ? TONES.white : tone, () => rr() * 4);
      });
      break;
    }
    case 'puffy': {
      // logo lettering: deep emboss shadow, thick white rim, glossy jelly fill, bright top gloss, sparkle
      const depth = Math.round(s * 0.09);
      x.save(); x.strokeStyle = t.line; x.fillStyle = t.line; x.lineWidth = s * 0.3 * ow;
      for (let d = depth; d > 0; d -= Math.max(1, depth / 10)) { x.strokeText(t.text, d * 0.25, y + d); x.fillText(t.text, d * 0.25, y + d); }
      x.restore();
      stroke('rgba(120,0,60,.35)', s * 0.34 * ow, 'rgba(160,0,80,.45)', s * 0.25);
      stroke('#ffffff', s * 0.3 * ow);
      stroke(lighten(t.fill, 0.75), s * 0.1 * ow);
      fillLayer(x, t, y, (o, w, S) => {
        const g = o.createLinearGradient(0, -S * 0.5, 0, S * 0.55); g.addColorStop(0, lighten(t.fill, 0.3)); g.addColorStop(0.4, t.fill); g.addColorStop(1, darken(t.fill, 0.35));
        o.fillStyle = g; o.fillRect(-w, -S, w * 2, S * 2);
        const g2 = o.createLinearGradient(0, -S * 0.42, 0, -S * 0.1); g2.addColorStop(0, 'rgba(255,255,255,.85)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
        o.fillStyle = g2; o.beginPath(); o.ellipse(0, -S * 0.27, w * 0.5, S * 0.13, 0, 0, Math.PI * 2); o.fill();
        o.fillStyle = 'rgba(255,255,255,.5)'; o.beginPath(); o.ellipse(0, S * 0.3, w * 0.4, S * 0.05, 0, 0, Math.PI * 2); o.fill();
      });
      { const m = measureText(t); twinkle(x, m.w * 0.38, -s * 0.36, s * 0.16); twinkle(x, -m.w * 0.34, -s * 0.3, s * 0.1); }
      break;
    }
    case 'hand':
      stroke(t.line, s * 0.3 * ow, t.glow ?? t.line, s * 0.35);
      x.fillStyle = t.fill; x.fillText(t.text, 0, y); break;
    case 'neon':
      stroke(t.line, s * 0.22 * ow, t.glow ?? t.line, s * 0.6);
      stroke(t.line, s * 0.16 * ow, t.glow ?? t.line, s * 0.25);
      stroke(lighten(t.line, 0.5), s * 0.08 * ow);
      x.fillStyle = t.fill; x.shadowColor = '#ffffff'; x.shadowBlur = s * 0.08; x.fillText(t.text, 0, y); break;
    case 'bubble': {
      const depth = Math.round(s * 0.07);
      x.save(); x.fillStyle = darken(t.line, 0.2); x.strokeStyle = darken(t.line, 0.2); x.lineWidth = s * 0.34 * ow;
      for (let d = depth; d > 0; d -= Math.max(1, depth / 8)) { x.strokeText(t.text, 0, y + d); x.fillText(t.text, 0, y + d); }
      x.restore();
      stroke(t.line, s * 0.34 * ow, 'rgba(60,0,30,.35)', s * 0.15);
      stroke('#ffffff', s * 0.18 * ow);
      fillLayer(x, t, y, (o, w, S) => {
        const g = o.createLinearGradient(0, -S * 0.5, 0, S * 0.5); g.addColorStop(0, lighten(t.fill, 0.6)); g.addColorStop(0.5, t.fill); g.addColorStop(1, darken(t.fill, 0.25));
        o.fillStyle = g; o.fillRect(-w, -S, w * 2, S * 2);
        o.fillStyle = 'rgba(255,255,255,.7)'; o.beginPath(); o.ellipse(0, -S * 0.3, w * 0.55, S * 0.14, 0, 0, Math.PI * 2); o.fill();
        o.fillStyle = 'rgba(255,255,255,.95)'; for (let i = -2; i <= 2; i++) { o.beginPath(); o.ellipse(i * w * 0.2 - S * 0.12, -S * 0.22, S * 0.06, S * 0.035, -0.5, 0, Math.PI * 2); o.fill(); }
      });
      break;
    }
    case 'glitter':
      stroke(darken(t.fill, 0.45), s * 0.36 * ow, 'rgba(60,0,30,.3)', s * 0.12);
      stroke(t.line, s * 0.22 * ow);
      fillLayer(x, t, y, (o, w, S) => {
        const g = o.createLinearGradient(-w / 2, -S / 2, w / 2, S / 2); g.addColorStop(0, lighten(t.fill, 0.3)); g.addColorStop(0.5, t.fill); g.addColorStop(1, darken(t.fill, 0.2));
        o.fillStyle = g; o.fillRect(-w, -S, w * 2, S * 2);
        const rng = mulberry32(t.text.length * 31 + 7);
        for (let i = 0; i < w * 1.4; i++) { o.globalAlpha = 0.4 + rng() * 0.6; o.fillStyle = rng() < 0.7 ? '#ffffff' : '#ffe680'; const r = S * (0.012 + rng() * 0.02); o.fillRect((rng() - 0.5) * w, (rng() - 0.5) * S, r, r); }
        o.globalAlpha = 1;
      });
      { const rng = mulberry32(3); const m = measureText(t); for (let i = 0; i < 3; i++) twinkle(x, (rng() - 0.5) * m.w * 0.8, (rng() - 0.6) * s * 0.8, s * (0.1 + rng() * 0.08)); }
      break;
    case 'marker':
      x.save(); x.fillStyle = 'rgba(40,10,25,.55)'; x.fillText(t.text, s * 0.03, y + s * 0.04); x.restore();
      x.fillStyle = t.fill; x.globalAlpha = 0.75; x.fillText(t.text, s * 0.012, y - s * 0.008); x.globalAlpha = 1; x.fillText(t.text, 0, y);
      break;
    case 'bold':
      stroke(t.line, s * 0.5 * ow, t.line, s * 0.2);
      stroke('#ffffff', s * 0.34 * ow);
      x.fillStyle = t.fill; x.fillText(t.text, 0, y); break;
    case 'glossy':
      stroke(t.line, s * 0.3 * ow, 'rgba(60,0,30,.35)', s * 0.14);
      stroke('#ffffff', s * 0.12 * ow);
      fillLayer(x, t, y, (o, w, S) => {
        const g = o.createLinearGradient(0, -S * 0.5, 0, S * 0.5); g.addColorStop(0, lighten(t.fill, 0.45)); g.addColorStop(0.48, t.fill); g.addColorStop(0.52, darken(t.fill, 0.15)); g.addColorStop(1, t.fill);
        o.fillStyle = g; o.fillRect(-w, -S, w * 2, S * 2);
        o.fillStyle = 'rgba(255,255,255,.55)'; o.fillRect(-w, -S * 0.4, w * 2, S * 0.18);
      });
      break;
    case 'y2k':
      stroke('#ffffff', s * 0.46 * ow, 'rgba(160,60,255,.6)', s * 0.3);
      stroke(t.line, s * 0.26 * ow);
      fillLayer(x, t, y, (o, w, S) => {
        const hg = o.createLinearGradient(-w / 2, -S / 2, w / 2, S / 2); ['#ff4fd8', '#9b6bff', '#2fd4ff', '#7dffb0', '#ffe14d', '#ff4fd8'].forEach((c, i, a) => hg.addColorStop(i / (a.length - 1), c));
        o.fillStyle = hg; o.fillRect(-w, -S, w * 2, S * 2);
        const g = o.createLinearGradient(0, -S * 0.5, 0, S * 0.5); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(80,40,120,.25)'); g.addColorStop(1, 'rgba(255,255,255,.3)');
        o.fillStyle = g; o.fillRect(-w, -S, w * 2, S * 2);
      });
      { const m = measureText(t); twinkle(x, m.w * 0.36, -s * 0.38, s * 0.2); twinkle(x, -m.w * 0.4, s * 0.32, s * 0.12); }
      break;
    case 'script':
      x.save(); x.shadowColor = t.line; x.shadowOffsetX = s * 0.05; x.shadowOffsetY = s * 0.06; x.strokeStyle = t.line; x.lineWidth = s * 0.14 * ow; x.strokeText(t.text, 0, y); x.restore();
      x.fillStyle = t.fill; x.fillText(t.text, 0, y);
      x.shadowColor = t.glow ?? 'rgba(255,255,255,.8)'; x.shadowBlur = s * 0.25; x.fillText(t.text, 0, y); break;
  }
  x.restore();
}
