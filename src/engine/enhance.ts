// Identity-preserving purikura light: tone + highlight diffusion + soft focus + gloss + glints.
// Never warps geometry and never shifts hue toward "whiter" skin: luminance-only lifts, hue kept.
import { mk, ctx2d, sparkle } from './util';
import type { PresetId } from './types';

export interface PresetParams { levels: number; lift: number; diffusion: number; soft: number; gloss: number; warm: number; flash: number; glints: number }
export const PRESETS: Record<PresetId, PresetParams & { name: string; jp: string; desc: string }> = {
  natural: { name: 'NATURAL', jp: 'ナチュラル', desc: 'Real skin texture, just better light', levels: 0.3, lift: 0.06, diffusion: 0.06, soft: 0.08, gloss: 0, warm: 2, flash: 0, glints: 0 },
  kawaii: { name: 'KAWAII', jp: 'かわいい', desc: 'Soft glow, flattering flash, gentle gloss', levels: 0.5, lift: 0.12, diffusion: 0.16, soft: 0.18, gloss: 0.12, warm: 5, flash: 0.12, glints: 3 },
  gyaru: { name: 'GYARU', jp: 'ギャル', desc: 'More sparkle and gloss — same face, same skin', levels: 0.6, lift: 0.16, diffusion: 0.24, soft: 0.24, gloss: 0.22, warm: 8, flash: 0.2, glints: 6 },
};

export function drawCover(x: CanvasRenderingContext2D, src: CanvasImageSource & { width: number; height: number }, w: number, h: number) {
  const sw = src.width, sh = src.height, ar = w / h; let cw, ch;
  if (sw / sh > ar) { ch = sh; cw = sh * ar; } else { cw = sw; ch = sw / ar; }
  x.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, w, h);
}
function blur(src: HTMLCanvasElement, factor: number) {
  let cur = src, w = src.width, h = src.height; const tw = Math.max(6, Math.round(src.width / factor));
  while (w > tw) { w = Math.max(tw, Math.round(w / 2)); h = Math.max(2, Math.round(h / 2)); const n = mk(w, h), nx = ctx2d(n); nx.imageSmoothingQuality = 'high'; nx.drawImage(cur, 0, 0, w, h); cur = n; }
  while (w * 2 <= src.width) { w *= 2; h *= 2; const n = mk(w, h), nx = ctx2d(n); nx.imageSmoothingQuality = 'high'; nx.drawImage(cur, 0, 0, w, h); cur = n; }
  return cur;
}

const cache = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();
export function enhance(src: HTMLCanvasElement, preset: PresetId, w: number, h: number): HTMLCanvasElement {
  w = Math.round(w); h = Math.round(h);
  const key = `${preset}:${w}x${h}`; let m = cache.get(src); if (!m) { m = new Map(); cache.set(src, m); }
  const hit = m.get(key); if (hit) return hit;
  const P = PRESETS[preset];
  const c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true })!; drawCover(x, src, w, h);
  const id = x.getImageData(0, 0, w, h), d = id.data;
  // 1) gentle auto-levels from the 1st/99th luminance percentile
  const hist = new Uint32Array(256);
  for (let p = 0; p < d.length; p += 16) hist[(d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8]++;
  const tot = hist.reduce((a, b) => a + b, 0); let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > tot * 0.01) { lo = i; break; } }
  acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > tot * 0.01) { hi = i; break; } }
  const span = Math.max(40, hi - lo);
  // 2) tone curve: levels mix, shadow/mid lift that never pushes whites, gloss S on top highlights
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    let v = i / 255; const lv = Math.min(1, Math.max(0, (i - lo) / span * 0.94 + 0.03));
    v = v + (lv - v) * P.levels;
    v = v + P.lift * v * (1 - v) * (1 - v) * 2.2;
    if (v > 0.7) { const t = (v - 0.7) / 0.3; v = 0.7 + 0.3 * (t + P.gloss * t * (1 - t) * 1.6); }
    lut[i] = Math.min(1, Math.max(0, v));
  }
  // apply on luminance only, keep each pixel's chroma/hue (identity + skin tone preserved)
  for (let p = 0; p < d.length; p += 4) {
    const r = d[p], g = d[p + 1], b = d[p + 2]; const L = (r * 77 + g * 150 + b * 29) >> 8;
    const nl = lut[L] * 255, k = L > 0 ? nl / L : 1; const t = nl / 255, wgt = 4 * t * (1 - t);
    d[p] = r * k + P.warm * wgt; d[p + 1] = g * k - P.warm * 0.15 * wgt; d[p + 2] = b * k + P.warm * 0.45 * wgt;
  }
  x.putImageData(id, 0, 0);
  // 3) highlight diffusion: isolate bright areas, blur, add back with screen
  if (P.diffusion > 0) {
    const hl = mk(w, h), hx = hl.getContext('2d', { willReadFrequently: true })!; hx.drawImage(c, 0, 0);
    const hd = hx.getImageData(0, 0, w, h), q = hd.data;
    for (let p = 0; p < q.length; p += 4) { const L = (q[p] * 77 + q[p + 1] * 150 + q[p + 2] * 29) >> 8; const f = L > 170 ? (L - 170) / 85 : 0; q[p] *= f; q[p + 1] *= f; q[p + 2] *= f; }
    hx.putImageData(hd, 0, 0);
    const bl = blur(hl, 12); x.globalCompositeOperation = 'screen'; x.globalAlpha = P.diffusion * 2.2; x.drawImage(bl, 0, 0, w, h);
  }
  // 4) soft focus that keeps texture: low-alpha lighten of a mild blur
  if (P.soft > 0) { const sb = blur(c, 6); x.globalCompositeOperation = 'lighten'; x.globalAlpha = P.soft; x.drawImage(sb, 0, 0, w, h); }
  // 5) soft flash from above the faces
  if (P.flash > 0) {
    x.globalCompositeOperation = 'soft-light'; x.globalAlpha = 1;
    const g = x.createRadialGradient(w * 0.5, h * 0.3, 0, w * 0.5, h * 0.35, Math.max(w, h) * 0.7);
    g.addColorStop(0, `rgba(255,246,250,${P.flash * 2.4})`); g.addColorStop(1, 'rgba(255,246,250,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  // 6) sparkle glints on the brightest small points (catchlights, jewelry)
  if (P.glints > 0) {
    const gx = 48, gy = Math.round(48 * h / w), cw = w / gx, ch = h / gy;
    const sm = mk(gx, gy), sx = sm.getContext('2d', { willReadFrequently: true })!; sx.drawImage(c, 0, 0, gx, gy);
    const sd = sx.getImageData(0, 0, gx, gy).data; const cand: [number, number, number][] = [];
    for (let j = 1; j < gy - 1; j++) for (let i = 1; i < gx - 1; i++) {
      const L = (sd[(j * gx + i) * 4] + sd[(j * gx + i) * 4 + 1] + sd[(j * gx + i) * 4 + 2]) / 3;
      if (L < 225) continue; let peak = true;
      for (let dj = -1; dj <= 1 && peak; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const o = ((j + dj) * gx + i + di) * 4; if ((sd[o] + sd[o + 1] + sd[o + 2]) / 3 >= L) { peak = false; break; } }
      if (peak) cand.push([i, j, L]);
    }
    cand.sort((a, b) => b[2] - a[2]);
    for (const [i, j] of cand.slice(0, P.glints)) sparkle(x, (i + 0.5) * cw, (j + 0.5) * ch, Math.min(w, h) * 0.018, 'rgba(255,255,255,.95)');
  }
  m.set(key, c);
  return c;
}
