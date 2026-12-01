// Four sheet themes (backgrounds + default frames + sticker sets + lettering) and the 10-frame library.
import { type Ctx, type Rng, resample, heartPoints, polyPath, wobbler, mulberry32, pick, jit } from './util';
import { leopardTile, ginghamTile } from './patterns';
import { stickerImage } from './stickers';
import { TONES, rhinestone, pearlBead, twinkle, holoFill } from './materials';
import type { FrameKind, Panel, PanelShape, ThemeId, TextStyle } from './types';

export interface PenStyle { style: TextStyle; fill: string; line: string; glow?: string }
type Bg = (x: Ctx, W: number, H: number, rng: Rng, u?: number, px?: number) => void;
export interface Theme {
  id: ThemeId; name: string; jp: string; tagline: string; bg: Bg; frames: FrameKind[];
  stickers: string[]; hero: string[]; fillers: string[]; captions: string[]; notes: string[];
  pens: PenStyle[]; dateStyle: PenStyle; doodle: { color: string; glow: string }; doodleAlt: { color: string; glow?: string };
  logo: { style: TextStyle; fill: string; line: string; sub: string; subLine: string };
}

/** Draw a sticker into a background/frame at sheet units, rendered at device resolution. */
export function putSticker(x: Ctx, id: string, cx: number, cy: number, size: number, rot = 0, px = 1) {
  const img = stickerImage(id, size * px), W = size * 1.32;
  x.save(); x.translate(cx, cy); x.rotate(rot); x.drawImage(img, -W / 2, -W / 2, W, W); x.restore();
}
function sparkleDust(x: Ctx, W: number, H: number, rng: Rng, n: number, colors: string[], r = 2.2) {
  for (let i = 0; i < n; i++) { x.globalAlpha = 0.35 + rng() * 0.65; x.fillStyle = colors[Math.floor(rng() * colors.length)]; const q = 0.6 + rng() * r; x.fillRect(rng() * W, rng() * H, q, q); }
  x.globalAlpha = 1;
}
/** A strip of white eyelet lace laid across the sheet. */
function laceBand(x: Ctx, cx: number, cy: number, len: number, w: number, rot: number) {
  x.save(); x.translate(cx, cy); x.rotate(rot);
  x.shadowColor = 'rgba(200,60,130,.3)'; x.shadowBlur = w * 0.25; x.shadowOffsetY = w * 0.08;
  x.fillStyle = 'rgba(255,255,255,.93)'; x.beginPath(); x.rect(-len / 2, -w / 2, len, w);
  const sc = w * 0.22; for (let px = -len / 2; px < len / 2; px += sc * 2) { x.moveTo(px + sc * 2, -w / 2); x.arc(px + sc, -w / 2, sc, 0, Math.PI, true); x.moveTo(px, w / 2); x.arc(px + sc, w / 2, sc, Math.PI, 0, true); }
  x.fill(); x.shadowColor = 'transparent';
  x.fillStyle = 'rgba(255,170,210,.55)';
  for (let px = -len / 2 + sc; px < len / 2; px += sc * 2) { x.beginPath(); x.arc(px, 0, sc * 0.34, 0, 7); x.fill(); x.beginPath(); x.arc(px + sc, -w * 0.22, sc * 0.18, 0, 7); x.arc(px + sc, w * 0.22, sc * 0.18, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(255,120,180,.6)'; x.setLineDash([w * 0.06, w * 0.05]); x.lineWidth = w * 0.025;
  for (const yy of [-w * 0.36, w * 0.36]) { x.beginPath(); x.moveTo(-len / 2, yy); x.lineTo(len / 2, yy); x.stroke(); }
  x.restore();
}
/** Rose cluster: 2-4 roses of varied size + a bow or pearls, never a repeating grid. */
function roseCluster(x: Ctx, cx: number, cy: number, s: number, rng: Rng, px: number, extra = 'satinBow', baby = false) {
  const n = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) putSticker(x, baby && rng() < 0.5 ? 'babyRose' : 'rose', cx + jit(rng, s * 0.55), cy + jit(rng, s * 0.45), s * (0.55 + rng() * 0.45), rng() * 6.28, px);
  putSticker(x, extra, cx + jit(rng, s * 0.3), cy - s * 0.35, s * 0.6, jit(rng, 0.4), px);
}

/* ---------------- backgrounds ---------------- */
const bgHeisei: Bg = (x, W, H, rng, u = 1, px = 1) => {
  const p = x.createPattern(ginghamTile('#ffb6d8', 'rgba(255,255,255,.75)', Math.max(8, Math.round(36 * u))), 'repeat')!;
  x.fillStyle = p; x.fillRect(0, 0, W, H);
  const v = x.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H / 2, Math.max(W, H) * 0.75); v.addColorStop(0, 'rgba(255,255,255,.35)'); v.addColorStop(1, 'rgba(255,90,170,.18)');
  x.fillStyle = v; x.fillRect(0, 0, W, H);
  laceBand(x, W * 0.5, H * 0.18, Math.hypot(W, H) * 1.2, 70 * u, -0.5);
  laceBand(x, W * 0.5, H * 0.8, Math.hypot(W, H) * 1.2, 56 * u, -0.5);
  for (const [fx, fy] of [[0.06, 0.04], [0.95, 0.5], [0.08, 0.97], [0.92, 0.96]]) roseCluster(x, W * fx, H * fy, 150 * u, rng, px);
  for (let i = 0; i < (W * H) / (90000 * u * u); i++) { const q = rng(); putSticker(x, q < 0.4 ? 'puffyHeart' : q < 0.7 ? 'sparkle' : 'rhinestoneHeart', rng() * W, rng() * H, (28 + rng() * 26) * u, jit(rng, 0.5), px); }
  sparkleDust(x, W, H, rng, Math.round((W * H) / (1800 * u * u)), ['#ffffff', '#e6e8f2', '#c9cdd8'], 2.4 * u);
  for (let i = 0; i < (W * H) / (70000 * u * u); i++) twinkle(x, rng() * W, rng() * H, (8 + rng() * 12) * u);
};
const bgAngel: Bg = (x, W, H, rng, u = 1, px = 1) => {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fff3f9'); g.addColorStop(0.5, '#ffdcee'); g.addColorStop(1, '#ffe9f4'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.globalAlpha = 0.25; x.fillStyle = x.createPattern(ginghamTile('#ffc6e0', 'rgba(255,255,255,.7)', Math.max(8, Math.round(26 * u))), 'repeat')!; x.fillRect(0, 0, W, H); x.restore();
  laceBand(x, W * 0.5, 30 * u, W * 1.2, 70 * u, 0); laceBand(x, W * 0.5, H - 30 * u, W * 1.2, 70 * u, 0);
  for (let i = 0; i < 14; i++) pearlBead(x, W * (0.05 + i * 0.07), H * 0.5 + Math.sin(i * 0.7) * 60 * u, 9 * u);
  for (let i = 0; i < (W * H) / (80000 * u * u); i++) putSticker(x, pick(['angelWings', 'pearlBow', 'puffyHeart', 'sparkle', 'pearlHeart'], rng), rng() * W, rng() * H, (40 + rng() * 40) * u, jit(rng, 0.4), px);
  sparkleDust(x, W, H, rng, Math.round((W * H) / (3000 * u * u)), ['#ffffff', '#ffd6ea'], 2 * u);
};
const bgY2K: Bg = (x, W, H, rng, u = 1, px = 1) => {
  x.fillStyle = holoFill(x, 0, 0, W, H); x.fillRect(0, 0, W, H);
  x.save(); x.globalCompositeOperation = 'soft-light'; const g = x.createLinearGradient(W, 0, 0, H);
  ['#ff3cc7', '#7d5cff', '#3cf0ff', '#ffe14d', '#ff3cc7'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c)); x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore();
  // holographic sheen bands
  x.save(); x.globalAlpha = 0.25; for (let i = 0; i < 6; i++) { x.fillStyle = '#ffffff'; x.save(); x.translate(rng() * W, 0); x.rotate(0.5); x.fillRect(0, -H, 20 * u + rng() * 60 * u, H * 3); x.restore(); } x.restore();
  sparkleDust(x, W, H, rng, Math.round((W * H) / (900 * u * u)), ['#ffffff', '#ff8ce0', '#8ce8ff', '#fff38c', '#c9a7ff', '#9dffc8'], 2.6 * u);
  for (let i = 0; i < (W * H) / (60000 * u * u); i++) putSticker(x, pick(['holoStar', 'goldStar', 'silverStar', 'butterfly', 'sparkle'], rng), rng() * W, rng() * H, (34 + rng() * 40) * u, jit(rng, 0.6), px);
  for (let i = 0; i < (W * H) / (50000 * u * u); i++) twinkle(x, rng() * W, rng() * H, (8 + rng() * 16) * u);
};
const bgBlack: Bg = (x, W, H, rng, u = 1, px = 1) => {
  x.fillStyle = '#16101a'; x.fillRect(0, 0, W, H);
  const lp = x.createPattern(leopardTile('#2a1e26', '#ff2e93', '#050204'), 'repeat')!; lp.setTransform(new DOMMatrix().scale(Math.max(0.3, u)));
  x.save(); x.globalAlpha = 0.3; x.fillStyle = lp; x.fillRect(0, 0, W, H); x.restore();
  x.save(); x.globalAlpha = 0.35; x.strokeStyle = '#ff2e93'; x.lineWidth = 2.5 * u; for (let d = -H; d < W; d += 90 * u) { x.beginPath(); x.moveTo(d, 0); x.lineTo(d + H, H); x.stroke(); } x.restore();
  for (const [fx, fy] of [[0.05, 0.05], [0.5, 0.0], [0.95, 0.06], [0.94, 0.42], [0.04, 0.5], [0.1, 0.96], [0.5, 1.0], [0.9, 0.95]]) roseCluster(x, W * fx, H * fy, 160 * u, rng, px, 'blackBow');
  sparkleDust(x, W, H, rng, Math.round((W * H) / (1500 * u * u)), ['#ffffff', '#ffd34d', '#ff8cc6'], 2.4 * u);
  for (let i = 0; i < (W * H) / (70000 * u * u); i++) putSticker(x, pick(['goldStar', 'rhinestoneHeart', 'crown', 'lips'], rng), rng() * W, rng() * H, (30 + rng() * 28) * u, jit(rng, 0.5), px);
};

export const THEMES: Record<ThemeId, Theme> = {
  heisei: {
    id: 'heisei', name: 'HEISEI GYARU', jp: '平成ギャル', tagline: 'pink gingham, roses, lace, rhinestones', bg: bgHeisei,
    frames: ['pinkLace', 'roseRibbon', 'rhinestoneHeart', 'gingham'],
    stickers: ['rhinestoneHeart', 'puffyHeart', 'satinBow', 'rose', 'crown', 'lips', 'cherries', 'decoPhone', 'glitterHeart', 'nail', 'hibiscus', 'sparkle'],
    hero: ['rhinestoneHeart', 'satinBow', 'crown', 'decoPhone', 'cherries', 'glitterHeart'], fillers: ['sparkle', 'puffyHeart', 'silverStar', 'sakura'],
    captions: ['最強ギャル', 'LOVE U', 'ずっ友♡', 'まぢらぶ', 'BFF 4EVER', '姫♡', 'あげぽよ', 'SO CUTE!', 'うちら最強', 'MY GIRLS'],
    notes: ['かわいすぎ!', 'this girl♡', 'ぴーす', 'ﾏｼﾞ天使', 'SLAY!'],
    pens: [{ style: 'hand', fill: '#ffffff', line: '#ff2e93', glow: '#ff6fb8' }, { style: 'bubble', fill: '#ff6fb5', line: '#99004a' }, { style: 'glitter', fill: '#ff2e93', line: '#ffffff' }, { style: 'neon', fill: '#fff0f8', line: '#ff2e93', glow: '#ff2e93' }],
    dateStyle: { style: 'hand', fill: '#fff36b', line: '#ff2e93', glow: '#ff2e93' },
    doodle: { color: '#ffffff', glow: '#ff2e93' }, doodleAlt: { color: '#ff2e93', glow: '#ffffff' },
    logo: { style: 'puffy', fill: '#ff4fa3', line: '#c4005f', sub: '#ffffff', subLine: '#ff2e93' },
  },
  angel: {
    id: 'angel', name: 'ANGEL KAWAII', jp: 'エンジェル', tagline: 'pastel, lace, pearls, wings', bg: bgAngel,
    frames: ['angelWing', 'pearl', 'pinkLace', 'silverGlitter'],
    stickers: ['angelWings', 'pearlBow', 'pearlHeart', 'cloud', 'bunny', 'teddy', 'sakura', 'puffyHeart', 'pearlStrand', 'sparkle', 'loveLetter', 'babyRose'],
    hero: ['angelWings', 'teddy', 'bunny', 'pearlBow', 'loveLetter', 'pearlHeart'], fillers: ['sparkle', 'puffyHeart', 'sakura', 'daisy'],
    captions: ['XOXO', 'CUTIES', '天使♡', 'SWEET MEMORIES', 'PRETTY GIRLS', 'だいすき', 'LOVE U', 'BESTIES FOREVER'],
    notes: ['天使!', 'ふわふわ♡', 'my angel', 'ちゅ♡', 'ぎゅー'],
    pens: [{ style: 'script', fill: '#ffffff', line: '#ff6fb8' }, { style: 'hand', fill: '#ffffff', line: '#ff8cc6', glow: '#ffb3d6' }, { style: 'bubble', fill: '#ffb3d6', line: '#c4005f' }, { style: 'glossy', fill: '#ff6fb5', line: '#c4005f' }],
    dateStyle: { style: 'hand', fill: '#ffffff', line: '#7fc8ff', glow: '#bfe6ff' },
    doodle: { color: '#ffffff', glow: '#ff8cc6' }, doodleAlt: { color: '#ff8cc6', glow: '#ffffff' },
    logo: { style: 'puffy', fill: '#ff6fb5', line: '#c4005f', sub: '#ffffff', subLine: '#ff8cc6' },
  },
  y2k: {
    id: 'y2k', name: 'Y2K POP', jp: 'Y2Kポップ', tagline: 'iridescent, holo, rainbow glitter', bg: bgY2K,
    frames: ['holo', 'silverGlitter', 'rhinestoneHeart', 'holo'],
    stickers: ['butterfly', 'holoStar', 'cd', 'heartSunnies', 'tamaEgg', 'lipGloss', 'snapClip', 'shootingStar', 'starTrio', 'glitterHeart', 'decoPhone', 'twinHearts'],
    hero: ['butterfly', 'cd', 'tamaEgg', 'heartSunnies', 'shootingStar', 'decoPhone'], fillers: ['holoStar', 'sparkle', 'silverStar', 'goldStar'],
    captions: ['BFF', 'SWEET GIRLS', 'Y2K♡', 'OMG!', 'GIRLS NIGHT', 'SLAY!', 'ﾁｮｰかわ', 'XOXO'],
    notes: ['ﾁｮｰ盛れ', 'iconic', 'galaxy♡', 'きらきら', 'mood'],
    pens: [{ style: 'y2k', fill: '#ffffff', line: '#141014' }, { style: 'neon', fill: '#fff0f8', line: '#ff3cc7', glow: '#ff3cc7' }, { style: 'glitter', fill: '#9a6bff', line: '#ffffff' }, { style: 'bubble', fill: '#c9a7ff', line: '#3a1a5a' }],
    dateStyle: { style: 'hand', fill: '#ffffff', line: '#7d5cff', glow: '#c9a7ff' },
    doodle: { color: '#ffffff', glow: '#ff3cc7' }, doodleAlt: { color: '#7d5cff', glow: '#ffffff' },
    logo: { style: 'puffy', fill: '#e85cff', line: '#8a2fd0', sub: '#ffffff', subLine: '#7d5cff' },
  },
  black: {
    id: 'black', name: 'GYARU BLACK', jp: '黒ギャル', tagline: 'black × hot pink, leopard, gold', bg: bgBlack,
    frames: ['blackPink', 'leopard', 'roseRibbon', 'rhinestoneHeart'],
    stickers: ['leopardHeart', 'blackBow', 'rose', 'crown', 'lips', 'goldStar', 'rhinestoneHeart', 'lipstick', 'nail', 'cherries', 'heartLock', 'enamelHeart'],
    hero: ['leopardHeart', 'blackBow', 'crown', 'lips', 'enamelHeart', 'lipstick'], fillers: ['goldStar', 'sparkle', 'rhinestoneHeart', 'cherries'],
    captions: ['最強ギャル', 'SLAY!', 'LOVE U', 'OMG!', 'GIRLS NIGHT', '姫♡', 'うちら最強', 'BFF 4EVER'],
    notes: ['ﾊﾞｲﾌﾞｽ↑', 'queen♡', 'ギャル最高', 'ﾏﾁﾞ', 'iconic'],
    pens: [{ style: 'bold', fill: '#141014', line: '#ff2e93' }, { style: 'neon', fill: '#fff0f8', line: '#ff2e93', glow: '#ff2e93' }, { style: 'glossy', fill: '#ff2e93', line: '#141014' }, { style: 'hand', fill: '#ffffff', line: '#ff2e93', glow: '#ff2e93' }],
    dateStyle: { style: 'hand', fill: '#ffd34d', line: '#141014', glow: '#ff2e93' },
    doodle: { color: '#ffffff', glow: '#ff2e93' }, doodleAlt: { color: '#ffd34d', glow: '#141014' },
    logo: { style: 'puffy', fill: '#ff4fa3', line: '#7a0040', sub: '#ffffff', subLine: '#ff2e93' },
  },
};

/* ---------------- frame library ---------------- */
export const FRAMES: { id: FrameKind; name: string; jp: string }[] = [
  { id: 'pinkLace', name: 'Pink lace', jp: 'レース' }, { id: 'rhinestoneHeart', name: 'Rhinestone', jp: 'ラインストーン' },
  { id: 'roseRibbon', name: 'Rose & ribbon', jp: 'ローズ' }, { id: 'silverGlitter', name: 'Silver glitter', jp: 'シルバーラメ' },
  { id: 'gingham', name: 'Pink gingham', jp: 'ギンガム' }, { id: 'leopard', name: 'Leopard', jp: 'ヒョウ柄' },
  { id: 'angelWing', name: 'Angel wings', jp: 'エンジェル' }, { id: 'holo', name: 'Holo Y2K', jp: 'ホロ' },
  { id: 'blackPink', name: 'Black × pink', jp: '黒ピンク' }, { id: 'pearl', name: 'White pearl', jp: 'パール' },
  { id: 'heartChain', name: 'Heart chain', jp: 'ハート' }, { id: 'floral', name: 'Floral', jp: 'お花' }, { id: 'ribbon', name: 'Satin ribbon', jp: 'リボン' },
];

export function shapePoints(shape: PanelShape, w: number, h: number): [number, number][] {
  if (shape === 'heart') return heartPoints(w * 1.02, h * 1.02, 160);
  const r = shape === 'round' ? Math.min(w, h) * 0.08 : Math.min(w, h) * 0.02;
  const pts: [number, number][] = []; const x0 = -w / 2, y0 = -h / 2;
  const corner = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= 8; i++) { const a = a0 + (i / 8) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  corner(x0 + w - r, y0 + r, -Math.PI / 2); corner(x0 + w - r, y0 + h - r, 0); corner(x0 + r, y0 + h - r, Math.PI / 2); corner(x0 + r, y0 + r, Math.PI);
  return pts;
}
export function shapePath(x: Ctx, p: Pick<Panel, 'shape' | 'w' | 'h'>) { polyPath(x, shapePoints(p.shape, p.w, p.h)); }
const inset = (pts: [number, number][], d: number, p: Panel): [number, number][] => { const sx = (p.w - 2 * d) / p.w, sy = (p.h - 2 * d) / p.h; return pts.map(([a, b]) => [a * sx, b * sy]); };
const corners = (p: Panel, k = 0.47): [number, number][] => p.shape === 'heart' ? [[-p.w * 0.32, -p.h * 0.36], [p.w * 0.32, -p.h * 0.36], [0, p.h * 0.48], [0, -p.h * 0.2]] : [[-p.w * k, -p.h * k], [p.w * k, -p.h * k], [p.w * k, p.h * k], [-p.w * k, p.h * k]];

export function drawFrame(x: Ctx, kind: FrameKind, p: Panel, rng: Rng, px = 1) {
  const out = shapePoints(p.shape, p.w, p.h), m = Math.min(p.w, p.h), C = corners(p);
  x.save(); x.lineJoin = 'round';
  const band = (style: string | CanvasGradient | CanvasPattern, w: number, pts = out) => { polyPath(x, pts); x.strokeStyle = style; x.lineWidth = w; x.stroke(); };
  switch (kind) {
    case 'pinkLace': {
      const pts = resample(out, m * 0.048);
      x.save(); x.shadowColor = 'rgba(220,60,140,.35)'; x.shadowBlur = m * 0.012; x.fillStyle = '#fff';
      for (const [a, b] of pts) { x.beginPath(); x.arc(a, b, m * 0.034, 0, 7); x.fill(); } x.restore();
      band('#ffffff', m * 0.04);
      x.fillStyle = '#ffb6d8'; for (const [a, b] of pts) { x.beginPath(); x.arc(a, b, m * 0.009, 0, 7); x.fill(); }
      band('#ff4fa3', m * 0.008, inset(out, m * 0.026, p));
      putSticker(x, 'pearlBow', C[0][0] * 0.0, p.shape === 'heart' ? -p.h * 0.22 : -p.h * 0.5, m * 0.2, 0, px);
      break;
    }
    case 'rhinestoneHeart': {
      band('#c9cdd8', m * 0.05); band('#ffffff', m * 0.012, inset(out, m * 0.022, p));
      const tones = [TONES.pink, TONES.white, TONES.pink, TONES.sky];
      resample(out, m * 0.044).forEach(([a, b], i) => rhinestone(x, a, b, m * 0.017, tones[i % tones.length], rng));
      putSticker(x, 'rhinestoneHeart', C[0][0], C[0][1], m * 0.17, -0.3, px); putSticker(x, 'rhinestoneHeart', C[2][0], C[2][1], m * 0.13, 0.3, px);
      break;
    }
    case 'roseRibbon': {
      band('#ff2e93', m * 0.045); band('#ffffff', m * 0.01, inset(out, m * 0.03, p));
      const [a0, b0] = C[0], [a2, b2] = C[2];
      for (let i = 0; i < 3; i++) putSticker(x, i === 1 ? 'babyRose' : 'rose', a0 + i * m * 0.08 - m * 0.02, b0 + (i % 2) * m * 0.06, m * (0.15 - i * 0.02), rng() * 6, px);
      for (let i = 0; i < 2; i++) putSticker(x, 'rose', a2 - i * m * 0.09, b2 - (i % 2) * m * 0.05, m * (0.14 - i * 0.02), rng() * 6, px);
      putSticker(x, 'satinBow', C[1][0] - m * 0.04, C[1][1] + m * 0.02, m * 0.2, 0.35, px);
      break;
    }
    case 'silverGlitter': {
      const g = x.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2); ['#ffffff', '#c3c7d4', '#8a8fa3', '#eef0f6', '#a7acbf'].forEach((c, i) => g.addColorStop(i / 4, c));
      band(g, m * 0.06);
      for (const [a, b] of resample(out, m * 0.006)) { if (rng() < 0.6) continue; x.globalAlpha = 0.5 + rng() * 0.5; x.fillStyle = rng() < 0.6 ? '#ffffff' : '#7d8195'; const r = m * (0.003 + rng() * 0.005); x.fillRect(a + jit(rng, m * 0.028), b + jit(rng, m * 0.028), r, r); }
      x.globalAlpha = 1; for (const [a, b] of resample(out, m * 0.22)) twinkle(x, a, b, m * 0.03);
      break;
    }
    case 'gingham': {
      const pat = x.createPattern(ginghamTile('#ff8cc6', 'rgba(255,255,255,.75)', Math.max(6, Math.round(m * 0.024))), 'repeat')!;
      band(pat, m * 0.08); band('#ffffff', m * 0.008, inset(out, m * 0.032, p));
      x.save(); x.setLineDash([m * 0.018, m * 0.012]); band('#ff4fa3', m * 0.006, inset(out, m * -0.028, p)); x.restore();
      for (const [a, b] of C.slice(0, 4)) putSticker(x, 'puffyHeart', a, b, m * 0.1, jit(rng, 0.4), px);
      break;
    }
    case 'leopard': {
      const pat = x.createPattern(leopardTile('#ffb0d5', '#ff5fa8', '#1c0d14'), 'repeat')!; pat.setTransform(new DOMMatrix().scale(m / 1000));
      band('#ffcc33', m * 0.1); band(pat, m * 0.085); band('#fff6c4', m * 0.006, inset(out, m * 0.044, p));
      putSticker(x, 'blackBow', 0, p.shape === 'heart' ? -p.h * 0.22 : -p.h * 0.5, m * 0.22, 0, px);
      break;
    }
    case 'angelWing': {
      x.save(); x.shadowColor = '#ffb3d6'; x.shadowBlur = m * 0.03; band('#ffffff', m * 0.04); x.restore();
      for (const [a, b] of resample(out, m * 0.07)) { x.fillStyle = '#ffd6ea'; x.beginPath(); x.arc(a, b, m * 0.006, 0, 7); x.fill(); }
      putSticker(x, 'angelWings', 0, p.shape === 'heart' ? -p.h * 0.26 : -p.h * 0.5, m * 0.42, 0, px);
      putSticker(x, 'cloud', C[2][0], C[2][1], m * 0.2, 0, px); putSticker(x, 'sparkle', C[3][0], C[3][1], m * 0.1, 0, px);
      break;
    }
    case 'holo': {
      band(holoFill(x, -p.w / 2, -p.h / 2, p.w / 2, p.h / 2), m * 0.065);
      const cols = ['#ffffff', '#ff8ce0', '#8ce8ff', '#fff38c', '#c9a7ff'];
      for (const [a, b] of resample(out, m * 0.008)) { if (rng() < 0.55) continue; x.fillStyle = cols[Math.floor(rng() * cols.length)]; const r = m * (0.003 + rng() * 0.004); x.fillRect(a + jit(rng, m * 0.03), b + jit(rng, m * 0.03), r, r); }
      band('rgba(255,255,255,.9)', m * 0.006, inset(out, m * 0.034, p));
      putSticker(x, 'holoStar', C[1][0], C[1][1], m * 0.16, 0.3, px); putSticker(x, 'butterfly', C[3][0], C[3][1], m * 0.16, -0.3, px);
      break;
    }
    case 'blackPink': {
      band('#141014', m * 0.075); band('#ff2e93', m * 0.016, inset(out, m * 0.03, p));
      for (const [a, b] of resample(inset(out, -m * 0.004, p), m * 0.05)) { const g = x.createRadialGradient(a - m * 0.004, b - m * 0.004, 0, a, b, m * 0.011); g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#c9cdd8'); g.addColorStop(1, '#5d6275'); x.fillStyle = g; x.beginPath(); x.arc(a, b, m * 0.011, 0, 7); x.fill(); }
      putSticker(x, 'leopardHeart', C[0][0], C[0][1], m * 0.16, -0.3, px); putSticker(x, 'crown', C[1][0], C[1][1] - m * 0.02, m * 0.15, 0.2, px);
      break;
    }
    case 'heartChain': {
      band('#ffffff', m * 0.05);
      resample(out, m * 0.075).forEach(([a, b], i) => putSticker(x, i % 3 === 2 ? 'crystalHeart' : 'puffyHeart', a, b, m * 0.075, (i % 2 ? 0.25 : -0.25), px));
      break;
    }
    case 'floral': {
      band('#ffb3d6', m * 0.04); band('#ffffff', m * 0.01, inset(out, m * 0.022, p));
      const fl = ['sakura', 'daisy', 'babyRose', 'hibiscus', 'sakura', 'rose'];
      resample(out, m * 0.11).forEach(([a, b], i) => putSticker(x, fl[i % fl.length], a + jit(rng, m * 0.01), b + jit(rng, m * 0.01), m * (0.08 + (i % 3) * 0.02), rng() * 6, px));
      break;
    }
    case 'ribbon': {
      const g = x.createLinearGradient(-p.w / 2, 0, p.w / 2, 0); g.addColorStop(0, '#ff8cc6'); g.addColorStop(0.5, '#ffd1e8'); g.addColorStop(1, '#ff6fb5');
      band('#c4005f', m * 0.075); band(g, m * 0.06);
      x.save(); polyPath(x, out); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = m * 0.01; x.stroke(); x.restore();
      x.save(); x.setLineDash([m * 0.012, m * 0.01]); band('rgba(196,0,95,.6)', m * 0.004, inset(out, m * 0.024, p)); band('rgba(196,0,95,.6)', m * 0.004, inset(out, -m * 0.024, p)); x.restore();
      putSticker(x, 'satinBow', 0, p.shape === 'heart' ? -p.h * 0.22 : -p.h * 0.5, m * 0.3, 0, px);
      break;
    }
    case 'pearl': {
      band('#ffffff', m * 0.03);
      for (const [a, b] of resample(out, m * 0.04)) pearlBead(x, a, b, m * 0.017);
      putSticker(x, 'pearlBow', C[1][0], C[1][1], m * 0.18, 0.4, px); putSticker(x, 'pearlBow', C[3][0], C[3][1], m * 0.14, -0.4, px);
      break;
    }
  }
  x.restore();
}

/** Small swatch for pickers. */
export function themeSwatch(id: ThemeId, w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; THEMES[id].bg(c.getContext('2d')!, w, h, mulberry32(4), 0.4, 1); return c;
}
export function frameSwatch(kind: FrameKind, w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!;
  x.fillStyle = '#fff0f7'; x.fillRect(0, 0, w, h);
  const p: Panel = { x: 0, y: 0, w: w * 0.62, h: h * 0.66, rot: 0, shape: 'rect' };
  x.translate(w / 2, h / 2 + h * 0.03);
  x.save(); shapePath(x, p); x.clip(); const g = x.createLinearGradient(0, -p.h / 2, 0, p.h / 2); g.addColorStop(0, '#f8e4ee'); g.addColorStop(1, '#e7c3d6'); x.fillStyle = g; x.fillRect(-w, -h, 2 * w, 2 * h);
  x.fillStyle = '#d9a98b'; x.beginPath(); x.arc(0, -p.h * 0.05, p.w * 0.18, 0, 7); x.fill(); x.fillStyle = '#ff8cc6'; x.beginPath(); x.ellipse(0, p.h * 0.42, p.w * 0.36, p.h * 0.26, 0, 0, 7); x.fill(); x.restore();
  drawFrame(x, kind, p, mulberry32(2), 1);
  return c;
}
void wobbler;
