// Shop / jewelry-box backdrop: soft baby-pink satin, a whisper of holo, tiny sparkles.
// Big ornaments only at the edges; the centre stays calm so the sheet is the star.
import { mulberry32, jit, pick } from './util';
import { putSticker } from './themes';
import { pearlBead, rhinestone, TONES, twinkle } from './materials';

function soften(src: HTMLCanvasElement, steps = 3) {
  let cur = src;
  for (let i = 0; i < steps; i++) { const n = document.createElement('canvas'); n.width = Math.max(4, cur.width >> 1); n.height = Math.max(4, cur.height >> 1); const x = n.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, n.width, n.height); cur = n; }
  return cur;
}

export function drawWallpaper(W: number, H: number, dpr = 1) {
  const c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const x = c.getContext('2d')!; x.scale(dpr, dpr); const rng = mulberry32(21), u = W / 1000;

  // 1) base: blush → baby pink → pearl white
  const g = x.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, '#fbe3ec'); g.addColorStop(0.45, '#f7d6e3'); g.addColorStop(1, '#fcebf2'); x.fillStyle = g; x.fillRect(0, 0, W, H);

  // 2) satin folds: broad light ridges with soft shadow valleys, drawn small then blurred up
  const S = document.createElement('canvas'); S.width = Math.round(W / 2); S.height = Math.round(H / 2); const s = S.getContext('2d')!; s.scale(0.5, 0.5); s.lineCap = 'round';
  const fold = (y0: number, amp: number, tilt: number, wide: number) => {
    const path = (dy: number) => { s.beginPath(); s.moveTo(-W * 0.2, y0 + dy); s.bezierCurveTo(W * 0.25, y0 - amp + tilt + dy, W * 0.6, y0 + amp + tilt * 2 + dy, W * 1.2, y0 + tilt * 3 + dy); };
    s.strokeStyle = 'rgba(214,150,178,.38)'; s.lineWidth = wide * 1.3; path(wide * 0.75); s.stroke();
    s.strokeStyle = 'rgba(255,255,255,.75)'; s.lineWidth = wide; path(0); s.stroke();
    s.strokeStyle = 'rgba(255,255,255,.9)'; s.lineWidth = wide * 0.28; path(-wide * 0.12); s.stroke();
  };
  for (let i = 0; i < 9; i++) fold(H * (i / 8) - H * 0.05 + jit(rng, H * 0.03), (90 + rng() * 140) * u, (40 + rng() * 60) * u, (55 + rng() * 70) * u);
  x.save(); x.globalAlpha = 0.9; x.imageSmoothingQuality = 'high'; x.drawImage(soften(S, 3), 0, 0, W, H); x.restore();

  // 3) a whisper of holographic sheen
  x.save(); x.globalCompositeOperation = 'soft-light'; x.globalAlpha = 0.35;
  const h = x.createLinearGradient(0, H, W, 0); ['#ffd1f3', '#d8c8ff', '#c8f4ff', '#fff3c8', '#ffd1f3'].forEach((col, i, a) => h.addColorStop(i / (a.length - 1), col));
  x.fillStyle = h; x.fillRect(0, 0, W, H); x.restore();

  // 4) light falloff toward the centre so the sheet sits in a glow
  const v = x.createRadialGradient(W / 2, H * 0.45, W * 0.1, W / 2, H * 0.45, W * 0.75); v.addColorStop(0, 'rgba(255,255,255,.45)'); v.addColorStop(1, 'rgba(240,190,212,.18)');
  x.fillStyle = v; x.fillRect(0, 0, W, H);

  // 5) delicate scatter, kept small and sparse, thinning toward the centre
  const edgeBias = () => { for (let k = 0; k < 8; k++) { const px = rng() * W, py = rng() * H; const dx = (px - W / 2) / (W / 2); if (Math.abs(dx) > 0.42 || rng() < 0.25) return [px, py]; } return [rng() < 0.5 ? W * 0.06 : W * 0.94, rng() * H]; };
  for (let i = 0; i < 260; i++) { const [px, py] = edgeBias(); x.globalAlpha = 0.35 + rng() * 0.5; x.fillStyle = pick(['#ffffff', '#ffffff', '#f3d2e1', '#e7e9f2'], rng); x.fillRect(px, py, 1.6 * u, 1.6 * u); }
  x.globalAlpha = 1;
  for (let i = 0; i < 26; i++) { const [px, py] = edgeBias(); twinkle(x, px, py, (5 + rng() * 9) * u, rng() < 0.7 ? '#ffffff' : '#ffd6e8'); }
  for (let i = 0; i < 14; i++) { const [px, py] = edgeBias(); pearlBead(x, px, py, (4 + rng() * 4) * u); }
  for (let i = 0; i < 10; i++) { const [px, py] = edgeBias(); rhinestone(x, px, py, (3.5 + rng() * 2.5) * u, rng() < 0.5 ? TONES.white : TONES.baby, () => 1); }
  x.save(); x.globalAlpha = 0.8; for (let i = 0; i < 12; i++) { const [px, py] = edgeBias(); putSticker(x, pick(['puffyHeart', 'crystalHeart', 'silverStar'], rng), px, py, (16 + rng() * 16) * u, jit(rng, 0.5), dpr); } x.restore();

  // 6) a few larger ornaments, edges and corners only
  putSticker(x, 'pearlBow', W * 0.07, H * 0.06, 110 * u, -0.35, dpr);
  for (let i = 0; i <= 16; i++) { const t = i / 16; pearlBead(x, W * (0.72 + t * 0.3), H * (0.02 + Math.sin(t * Math.PI) * 0.05), 6.5 * u); }
  putSticker(x, 'babyRose', W * 0.05, H * 0.93, 90 * u, 0.4, dpr); putSticker(x, 'babyRose', W * 0.11, H * 0.97, 60 * u, 1.4, dpr);
  putSticker(x, 'satinBow', W * 0.95, H * 0.9, 90 * u, 0.3, dpr);
  putSticker(x, 'sparkle', W * 0.93, H * 0.35, 34 * u, 0, dpr); putSticker(x, 'gemHeart', W * 0.06, H * 0.48, 40 * u, -0.3, dpr);
  return c;
}
