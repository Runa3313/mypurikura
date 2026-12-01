// Full-bleed decorated entrance artwork per theme (ref #1–#5). Drawn on canvas so every sticker
// uses the same glossy material system as the sheet itself.
import { mulberry32, heartPoints, resample } from './util';
import { THEMES, putSticker } from './themes';
import { drawText, measureText } from './text';
import { pearlBead } from './materials';
import type { TextDeco, ThemeId } from './types';

type Item = [id: string, fx: number, fy: number, size: number, rot?: number];
const DECOR: Record<ThemeId, Item[]> = {
  heisei: [['pearlStrand', 0.24, 0.035, 0.52, -0.1], ['satinBow', 0.82, 0.07, 0.36, 0.2], ['puffyHeart', 0.1, 0.3, 0.15, -0.3], ['rhinestoneHeart', 0.88, 0.33, 0.15, 0.25],
    ['crystalHeart', 0.9, 0.56, 0.12, 0.2], ['puffyHeart', 0.07, 0.55, 0.09, 0.2], ['cherries', 0.14, 0.88, 0.22, -0.2], ['gemHeart', 0.44, 0.92, 0.16, 0.1], ['pearlBow', 0.74, 0.9, 0.22, 0.15], ['sparkle', 0.92, 0.78, 0.09], ['sparkle', 0.3, 0.12, 0.06], ['glitterHeart', 0.1, 0.47, 0.14, -0.2], ['satinBow', 0.9, 0.47, 0.18, 0.3]],
  black: [['rose', 0.06, 0.05, 0.3], ['rose', 0.22, 0.02, 0.2], ['rose', 0.92, 0.06, 0.32], ['rose', 0.75, 0.02, 0.22], ['rose', 0.06, 0.32, 0.18], ['rose', 0.96, 0.84, 0.22], ['pearlStrand', 0.55, 0.03, 0.4, 0.1], ['blackBow', 0.18, 0.84, 0.24, -0.2], ['decoPhone', 0.82, 0.86, 0.34, 0.15],
    ['rose', 0.05, 0.6, 0.22], ['rose', 0.95, 0.55, 0.2], ['crown', 0.84, 0.66, 0.14, 0.3], ['sparkle', 0.12, 0.36, 0.08], ['rose', 0.5, 0.97, 0.22], ['rhinestoneHeart', 0.9, 0.3, 0.1]],
  y2k: [['butterfly', 0.16, 0.08, 0.24, -0.3], ['gemHeart', 0.66, 0.05, 0.16, 0.2], ['butterfly', 0.9, 0.17, 0.2, 0.3], ['crystalHeart', 0.08, 0.38, 0.12], ['holoStar', 0.92, 0.4, 0.12],
    ['crystalHeart', 0.88, 0.62, 0.14, 0.3], ['butterfly', 0.1, 0.8, 0.24, 0.2], ['gemHeart', 0.36, 0.93, 0.13], ['crystalHeart', 0.62, 0.92, 0.1], ['butterfly', 0.88, 0.86, 0.2, -0.3], ['sparkle', 0.5, 0.06, 0.07]],
  angel: [['angelWings', 0.5, 0.05, 0.42], ['pearlBow', 0.1, 0.08, 0.2, -0.3], ['pearlBow', 0.9, 0.08, 0.2, 0.3], ['satinBow', 0.72, 0.52, 0.3, 0.25], ['gemHeart', 0.2, 0.5, 0.12, -0.2],
    ['puffyHeart', 0.1, 0.86, 0.16], ['pearlHeart', 0.88, 0.86, 0.2], ['sparkle', 0.5, 0.92, 0.08], ['crystalHeart', 0.36, 0.95, 0.1]],
};
export const TAGLINE: Record<ThemeId, string> = {
  heisei: "Let's take the cutest photos together ♡", black: 'Besties forever ♡', y2k: 'Make memories with your besties ♡', angel: 'Best day together ♡',
};
const LOGO: Record<ThemeId, { fill: string; line: string }> = {
  heisei: { fill: '#ff4fa3', line: '#c4005f' }, black: { fill: '#ff4fa3', line: '#7a0040' }, y2k: { fill: '#e85cff', line: '#8a2fd0' }, angel: { fill: '#ff5fae', line: '#c4005f' },
};

function txt(text: string, style: TextDeco['style'], size: number, fill: string, line: string, glow?: string): TextDeco {
  return { id: 'l', kind: 'text', text, style, size, fill, line, glow, x: 0, y: 0, rot: 0, scale: 1 };
}

/** W×H in css px; dpr = device pixel ratio. Returns a canvas ready to use as the hero. */
export function drawLanding(theme: ThemeId, W: number, H: number, dpr: number) {
  const c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const x = c.getContext('2d')!; x.scale(dpr, dpr);
  const rng = mulberry32(42), u = W / 600;
  THEMES[theme].bg(x, W, H, rng, u, dpr);
  // soft glow behind the logo so it always reads
  const gl = x.createRadialGradient(W / 2, H * 0.26, 0, W / 2, H * 0.26, W * 0.6);
  gl.addColorStop(0, theme === 'black' ? 'rgba(255,46,147,.35)' : 'rgba(255,255,255,.7)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gl; x.fillRect(0, 0, W, H);
  if (theme === 'angel') { // big puffy lace heart behind the logo (ref #5)
    const cx = W / 2, cy = H * 0.29, hw = W * 0.98, hh = H * 0.5;
    const pts = heartPoints(hw, hh, 200).map(([a, b]) => [a + cx, b + cy] as [number, number]);
    x.save(); x.fillStyle = '#fff'; x.shadowColor = 'rgba(255,90,170,.4)'; x.shadowBlur = 20 * u;
    for (const [a, b] of resample(pts, 26 * u)) { x.beginPath(); x.arc(a, b, 16 * u, 0, 7); x.fill(); } x.restore();
    const g = x.createRadialGradient(cx - hw * 0.2, cy - hh * 0.2, 0, cx, cy, hw * 0.6); g.addColorStop(0, '#ffe3f0'); g.addColorStop(0.6, '#ff9ccd'); g.addColorStop(1, '#ff5fae');
    x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fillStyle = g; x.fill();
    for (const [a, b] of resample(pts, 18 * u)) pearlBead(x, a, b, 5.5 * u);
  }
  for (const [id, fx, fy, sz, rot = 0] of DECOR[theme]) putSticker(x, id, W * fx, H * fy, W * sz, rot, dpr);
  const L = LOGO[theme];
  const put = (t: TextDeco, cy: number, rot: number, maxW: number) => { const m = measureText(t); if (m.w > maxW) t.size *= maxW / m.w; x.save(); x.translate(W / 2, cy); x.rotate(rot); drawText(x, t); x.restore(); };
  put(txt('My', 'puffy', W * 0.24, L.fill, L.line), H * 0.17, -0.1, W * 0.5);
  put(txt('PURIKURA♡', 'puffy', W * 0.16, L.fill, L.line), H * 0.28, -0.07, W * 0.98);
  put(txt(TAGLINE[theme], 'script', W * 0.06, '#ffffff', theme === 'black' ? '#ff2e93' : '#ff4fa3', '#ff8cc6'), H * 0.4, -0.06, W * 0.86);
  return c;
}
