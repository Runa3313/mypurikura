import { type Ctx, mulberry32, deg, todayStr } from './util';
import { THEMES, drawFrame, shapePath } from './themes';
import { getLayout } from './layouts';
import { enhance } from './enhance';
import { stickerImage, stickerBox, STICKER_MAP } from './stickers';
import { assetMeta, assetImage, ensureAssets } from './assets';
import { drawText, measureText } from './text';
import { drawDoodle } from './doodle';
import type { Deco, SheetState, TextDeco } from './types';

/** Background, photos, frames and logo — everything that isn't a movable decoration. */
export function renderBase(x: Ctx, s: Pick<SheetState, 'theme' | 'layout' | 'preset' | 'seed' | 'photos' | 'frame'>, pxScale = 1) {
  const T = THEMES[s.theme], L = getLayout(s.layout);
  T.bg(x, L.W, L.H, mulberry32(s.seed ^ 0x51f), 1, pxScale);
  L.panels.forEach((p, i) => {
    x.save(); x.translate(p.x + p.w / 2, p.y + p.h / 2); x.rotate(deg(p.rot));
    // white sticker-paper backing with a soft lift
    x.save(); x.shadowColor = 'rgba(20,0,10,.45)'; x.shadowBlur = 26; x.shadowOffsetY = 10;
    shapePath(x, { ...p, w: p.w + 22, h: p.h + 22 }); x.fillStyle = '#ffffff'; x.fill(); x.restore();
    x.save(); shapePath(x, p); x.clip();
    const photo = s.photos[i % s.photos.length];
    if (photo) { const e = enhance(photo, s.preset, p.w * pxScale, p.h * pxScale); x.drawImage(e, -p.w / 2, -p.h / 2, p.w, p.h); }
    x.restore();
    drawFrame(x, s.frame === 'theme' ? T.frames[(i + s.seed) % T.frames.length] : s.frame, p, mulberry32(s.seed + i * 99), pxScale);
    x.restore();
  });
  drawLogo(x, s.theme, s.layout);
}

export function drawLogo(x: Ctx, theme: SheetState['theme'], layout: SheetState['layout']) {
  const T = THEMES[theme], lg = getLayout(layout).logo;
  x.save(); x.translate(lg.x + lg.w / 2, lg.y + lg.h / 2); x.rotate(deg(lg.rot));
  const tall = lg.h > lg.w * 0.7;
  const mk = (text: string, style: TextDeco['style'], size: number, fill: string, line: string, glow?: string): TextDeco =>
    ({ id: 'logo', kind: 'text', text, style, size, fill, line, glow, x: 0, y: 0, rot: 0, scale: 1 });
  const fit = (t: TextDeco, maxW: number) => { const m = measureText(t); if (m.w > maxW) t.size *= maxW / m.w; return t; };
  const put = (t: TextDeco, y: number, rot = 0) => { x.save(); x.translate(0, y); x.rotate(deg(rot)); drawText(x, t); x.restore(); };
  const lg2 = T.logo;
  if (tall) {
    put(fit(mk('My', 'script', lg.w * 0.24, '#ffffff', lg2.subLine), lg.w * 0.6), -lg.h * 0.33, -8);
    put(fit(mk('PURIKURA', lg2.style, lg.w * 0.2, lg2.fill, lg2.line), lg.w * 0.95), -lg.h * 0.12);
    put(fit(mk('まいぷり♡', 'hand', lg.w * 0.11, lg2.sub, lg2.subLine), lg.w * 0.7), lg.h * 0.08, 3);
    put(mk(todayStr(), 'hand', lg.w * 0.065, '#ffffff', lg2.subLine, lg2.subLine), lg.h * 0.24);
  } else {
    x.save(); x.translate(-lg.w * 0.36, 0); put(fit(mk('My', 'script', lg.h * 0.36, '#ffffff', lg2.subLine), lg.w * 0.2), -lg.h * 0.14, -10); x.restore();
    x.save(); x.translate(lg.w * 0.08, 0); put(fit(mk('PURIKURA', lg2.style, lg.h * 0.32, lg2.fill, lg2.line), lg.w * 0.66), -lg.h * 0.14); x.restore();
    x.save(); x.translate(-lg.w * 0.26, 0); put(mk('まいぷり♡ ' + todayStr(), 'hand', lg.h * 0.11, '#ffffff', lg2.subLine, lg2.subLine), lg.h * 0.3, -2); x.restore();
  }
  x.restore();
}

export function itemSize(d: Deco): { w: number; h: number } {
  if (d.kind === 'sticker') {
    const a = assetMeta(d.sticker);
    if (a) { const W = (d.size * a.w) / a.unit, H = (d.size * a.h) / a.unit; return { w: W * a.box[0], h: H * a.box[1] }; }
    return stickerBox(d.sticker, d.size);
  }
  if (d.kind === 'text') return measureText(d);
  return { w: d.w + d.width * 2, h: d.h + d.width * 2 };
}

export function drawItem(x: Ctx, d: Deco) {
  x.save(); x.translate(d.x, d.y); x.rotate(deg(d.rot)); x.scale(d.scale, d.scale);
  if (d.kind === 'sticker') {
    const a = assetMeta(d.sticker), im = a ? assetImage(d.sticker) : undefined;
    if (a && im) { const W = (d.size * a.w) / a.unit, H = (d.size * a.h) / a.unit; x.drawImage(im, -W / 2, -H / 2, W, H); }
    else if (STICKER_MAP[d.sticker]) { // procedural fallback while the file loads
      const t = x.getTransform(); const px = d.size * Math.hypot(t.a, t.b);
      const img = stickerImage(d.sticker, px); const W = d.size * 1.32; x.drawImage(img, -W / 2, -W / 2, W, W);
    }
  } else if (d.kind === 'text') drawText(x, d);
  else drawDoodle(x, d);
  x.restore();
}
export function renderItems(x: Ctx, items: Deco[]) { for (const d of items) drawItem(x, d); }

/** Sheet-space point → is it inside the item's box? */
export function hitItem(d: Deco, px: number, py: number, pad = 0) {
  const r = -deg(d.rot), dx = px - d.x, dy = py - d.y;
  const lx = (dx * Math.cos(r) - dy * Math.sin(r)) / d.scale, ly = (dx * Math.sin(r) + dy * Math.cos(r)) / d.scale;
  const { w, h } = itemSize(d); return Math.abs(lx) <= w / 2 + pad && Math.abs(ly) <= h / 2 + pad;
}
export function hitTest(items: Deco[], px: number, py: number, pad = 0): Deco | null {
  for (let i = items.length - 1; i >= 0; i--) if (hitItem(items[i], px, py, pad)) return items[i];
  return null;
}

/** Make sure every decoration file used on the sheet is decoded (call before exporting). */
export const prepareSheet = (s: SheetState) => ensureAssets(s.items.filter((d) => d.kind === 'sticker').map((d) => (d as { sticker: string }).sticker));

/** Full-resolution export. */
export function renderSheet(s: SheetState, scale = 1): HTMLCanvasElement {
  const L = getLayout(s.layout); const c = document.createElement('canvas');
  c.width = Math.round(L.W * scale); c.height = Math.round(L.H * scale);
  const x = c.getContext('2d')!; x.scale(scale, scale);
  renderBase(x, s, scale); renderItems(x, s.items);
  return c;
}
