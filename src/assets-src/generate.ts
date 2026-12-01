// Asset generators → transparent WebP files + manifest metadata.
// Run `npm run assets` to (re)build /public/assets/decorations/**. The editor never imports this file:
// it only reads manifest.json, so new artwork = drop a file in a category folder + add a manifest entry.
import { STICKERS } from '../engine/stickers';
import { drawText, measureText } from '../engine/text';
import { frameSwatch, FRAMES } from '../engine/themes';
import { mulberry32 } from '../engine/util';
import { twinkle } from '../engine/materials';
import type { TextDeco, TextStyle } from '../engine/types';

export interface AssetMeta {
  id: string; cat: string; name: string; file: string; kind: 'sticker' | 'text' | 'handwriting' | 'frame';
  w: number; h: number; unit: number; box: [number, number]; size: number; frame?: string; tags?: string[];
}
export interface Built { meta: AssetMeta; data: string }

const ART = 512; // sticker art size; files are ART*1.32 square

/** Thick white die-cut edge + soft lift shadow around whatever is on `art`. */
function dieCut(art: HTMLCanvasElement, edge: number) {
  const pad = Math.ceil(edge * 2.2), W = art.width + pad * 2, H = art.height + pad * 2;
  const sil = document.createElement('canvas'); sil.width = W; sil.height = H; const sx = sil.getContext('2d')!;
  sx.drawImage(art, pad, pad); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#fff'; sx.fillRect(0, 0, W, H);
  const out = document.createElement('canvas'); out.width = W; out.height = H; const o = out.getContext('2d')!;
  o.save(); o.shadowColor = 'rgba(200,40,120,.4)'; o.shadowBlur = edge * 1.2; o.shadowOffsetY = edge * 0.5;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; o.drawImage(sil, Math.cos(a) * edge, Math.sin(a) * edge); } o.restore();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; o.drawImage(sil, Math.cos(a) * edge, Math.sin(a) * edge); }
  // faint pink inner rim so the white edge reads as a raised sticker
  o.save(); o.globalAlpha = 0.25; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; o.drawImage(sil, Math.cos(a) * edge * 0.45, Math.sin(a) * edge * 0.45); } o.restore();
  o.drawImage(art, pad, pad);
  return out;
}
function trim(c: HTMLCanvasElement, margin = 6) {
  const x = c.getContext('2d')!, d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 6) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  x0 = Math.max(0, x0 - margin); y0 = Math.max(0, y0 - margin); x1 = Math.min(c.width - 1, x1 + margin); y1 = Math.min(c.height - 1, y1 + margin);
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d')!.drawImage(c, -x0, -y0); return o;
}
const webp = (c: HTMLCanvasElement) => c.toDataURL('image/webp', 0.9);

/* ---------- 3D text stickers ---------- */
const TEXT_STICKERS: [string, string, TextStyle, string?, string?][] = [
  ['love', 'LOVE♡', 'puffy'], ['cuties', 'CUTIES', 'white3d'], ['bestFriends', 'BEST FRIENDS', 'chrome'], ['xoxo', 'XOXO', 'rhinestone'],
  ['omg', 'OMG!', 'neon', '#fff0f8', '#ff2e93'], ['sweetGirls', 'SWEET GIRLS', 'y2k'], ['saikyoGal', '最強ギャル', 'bubble', '#ff6fb5', '#99004a'],
  ['zuttomo', 'ずっ友♡', 'puffy'], ['kawaisugi', 'かわいすぎ！', 'hand', '#ffffff', '#ff2e93'], ['majiTenshi', 'まぢ天使', 'white3d'],
  ['hime', '姫♡', 'rhinestone'], ['peace', 'ぴーす！', 'glitter', '#ff2e93', '#ffffff'], ['bff', 'BFF', 'chrome'], ['slay', 'SLAY!', 'puffy', '#c95cff', '#6a1fa8'],
  ['y2kLove', 'Y2K♡', 'y2k'], ['loveChrome', 'LOVE', 'chrome'], ['omgPuffy', 'OMG!', 'white3d'], ['gal', 'GAL', 'glossy', '#ff4fa3', '#99004a'],
];
function textSticker(text: string, style: TextStyle, fill?: string, line?: string) {
  const base = { puffy: ['#ff4fa3', '#c4005f'], white3d: ['#ffffff', '#ff2e93'], chrome: ['#ff2e93', '#2a2030'], rhinestone: ['#ff5fae', '#ffffff'], y2k: ['#ffffff', '#141014'] } as Record<string, string[]>;
  const t: TextDeco = { id: '', kind: 'text', text, style, size: 150, fill: fill ?? base[style]?.[0] ?? '#ff4fa3', line: line ?? base[style]?.[1] ?? '#c4005f', glow: line, x: 0, y: 0, rot: 0, scale: 1 };
  const m = measureText(t); if (m.w > 1100) t.size *= 1100 / m.w; const m2 = measureText(t);
  const c = document.createElement('canvas'); c.width = Math.ceil(m2.w + t.size); c.height = Math.ceil(m2.h + t.size * 0.8);
  const x = c.getContext('2d')!; x.translate(c.width / 2, c.height / 2); drawText(x, t);
  return dieCut(trim(c, 4), 14);
}

/* ---------- handwritten gyaru phrases (per-character jitter = real handwriting) ---------- */
const HAND: [string, string, string, string, string][] = [
  ['daisuki', 'だいすき♡', '#ffffff', '#ff2e93', 'Hachi Maru Pop'], ['zuttoIssho', 'ずっと一緒！', '#ff2e93', '#ffffff', 'Hachi Maru Pop'],
  ['saikyoCombi', '最強コンビ', '#ffffff', '#141014', 'Yusei Magic'], ['majiKawaii', 'まぢかわいい', '#fff36b', '#ff2e93', 'Hachi Maru Pop'],
  ['shinyu', '親友しか勝たん', '#ffffff', '#ff2e93', 'Yusei Magic'], ['moreta', '今日も盛れた♡', '#ff6fb5', '#ffffff', 'Hachi Maru Pop'],
  ['loveYou', 'LOVE YOU', '#ffffff', '#ff2e93', 'Hachi Maru Pop'], ['bestDay', 'BEST DAY', '#ffffff', '#7d5cff', 'Yusei Magic'],
  ['arigato', 'ありがと♡', '#ffffff', '#ff8cc6', 'Hachi Maru Pop'], ['uchira', 'うちら♡', '#141014', '#ffffff', 'Yusei Magic'],
];
function handwriting(text: string, fill: string, line: string, font: string, seed: number) {
  const size = 130, rng = mulberry32(seed);
  const c = document.createElement('canvas'); c.width = size * text.length * 1.1 + size; c.height = size * 2.2; const x = c.getContext('2d')!;
  x.font = `${size}px "${font}", "Hachi Maru Pop", cursive`; x.textBaseline = 'middle'; x.lineJoin = 'round';
  let pen = size * 0.5; const glyphs: { ch: string; x: number; y: number; r: number; k: number }[] = [];
  for (const ch of text) { const w = x.measureText(ch).width; glyphs.push({ ch, x: pen + w / 2, y: c.height / 2 + (rng() - 0.5) * size * 0.16 + Math.sin(pen / size) * size * 0.06, r: (rng() - 0.5) * 0.22, k: 0.92 + rng() * 0.16 }); pen += w * (0.9 + rng() * 0.08); }
  const pass = (fn: (g: (typeof glyphs)[number]) => void) => glyphs.forEach((g) => { x.save(); x.translate(g.x, g.y); x.rotate(g.r); x.scale(g.k, g.k); x.textAlign = 'center'; fn(g); x.restore(); });
  pass((g) => { x.shadowColor = 'rgba(120,0,60,.55)'; x.shadowBlur = size * 0.12; x.shadowOffsetY = size * 0.04; x.strokeStyle = line === '#ffffff' ? '#ff2e93' : line; x.lineWidth = size * 0.42; x.strokeText(g.ch, 0, 0); });
  pass((g) => { x.shadowColor = line; x.shadowBlur = size * 0.2; x.strokeStyle = line; x.lineWidth = size * 0.28; x.strokeText(g.ch, 0, 0); });
  pass((g) => { x.fillStyle = fill; x.fillText(g.ch, 0, 0); });
  // hand-drawn underline with a little heart at the end
  x.save(); x.strokeStyle = line; x.lineWidth = size * 0.1; x.lineCap = 'round'; x.shadowColor = line; x.shadowBlur = size * 0.15; x.beginPath();
  const uy = c.height / 2 + size * 0.62; x.moveTo(size * 0.6, uy); x.bezierCurveTo(pen * 0.35, uy + size * 0.18, pen * 0.7, uy - size * 0.12, pen - size * 0.2, uy + size * 0.04); x.stroke();
  x.strokeStyle = fill; x.lineWidth = size * 0.045; x.stroke(); x.restore();
  twinkle(x, pen - size * 0.05, c.height / 2 - size * 0.55, size * 0.18, fill === '#141014' ? '#ffffff' : fill);
  return trim(c, 8);
}

export async function buildAll(): Promise<Built[]> {
  const out: Built[] = [];
  const catOf: Record<string, string> = { heart: 'hearts', gyaru: 'gyaru', angel: 'angel', sparkle: 'sparkles', seasonal: 'seasonal', doodle: 'handwriting' };
  for (const st of STICKERS) {
    const c = document.createElement('canvas'); c.width = c.height = Math.round(ART * 1.32); const x = c.getContext('2d')!; x.translate(c.width / 2, c.height / 2); st.draw(x, ART);
    const a = Math.max(0.5, st.aspect ?? 1);
    out.push({ data: webp(c), meta: { id: st.id, cat: catOf[st.cat], name: st.name, file: `${catOf[st.cat]}/${st.id}.webp`, kind: st.cat === 'doodle' ? 'handwriting' : 'sticker', w: c.width, h: c.height, unit: ART, box: [1 / 1.32, a / 1.32], size: 0.16 } });
    await new Promise((r) => setTimeout(r, 0));
  }
  for (const [id, text, style, fill, line] of TEXT_STICKERS) {
    const c = textSticker(text, style, fill, line);
    out.push({ data: webp(c), meta: { id: `t_${id}`, cat: 'text', name: text, file: `text/${id}.webp`, kind: 'text', w: c.width, h: c.height, unit: c.width, box: [0.9, 0.85], size: Math.min(0.42, 0.06 * text.length + 0.1), tags: [style] } });
  }
  HAND.forEach(([id, text, fill, line, font], i) => {
    const c = handwriting(text, fill, line, font, i * 17 + 3);
    out.push({ data: webp(c), meta: { id: `h_${id}`, cat: 'handwriting', name: text, file: `handwriting/${id}.webp`, kind: 'handwriting', w: c.width, h: c.height, unit: c.width, box: [0.92, 0.8], size: Math.min(0.46, 0.055 * text.length + 0.08) } });
  });
  for (const f of FRAMES) {
    const c = frameSwatch(f.id, 300, 340);
    out.push({ data: webp(c), meta: { id: `f_${f.id}`, cat: 'frames', name: f.name, file: `frames/${f.id}.webp`, kind: 'frame', frame: f.id, w: c.width, h: c.height, unit: c.width, box: [1, 1], size: 0 } });
  }
  return out;
}
