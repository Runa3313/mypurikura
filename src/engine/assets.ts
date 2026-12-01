// Runtime decoration library. Everything the editor offers comes from
// public/assets/decorations/manifest.json, so new artwork needs no code change:
// add the file to a category folder and an entry to the manifest.
export interface AssetMeta {
  id: string; cat: string; name: string; file: string; kind: 'sticker' | 'text' | 'handwriting' | 'frame';
  w: number; h: number; unit: number; box: [number, number]; size: number; frame?: string; tags?: string[];
}
export interface Category { id: string; name: string; jp: string; icon: string }
interface Manifest { version: number; base: string; categories: Category[]; assets: AssetMeta[] }

let manifest: Manifest | null = null;
const byId = new Map<string, AssetMeta>();
const imgs = new Map<string, HTMLImageElement>();
const waiting = new Map<string, Promise<HTMLImageElement>>();
const listeners = new Set<() => void>();
let base = './assets/decorations/';

export async function loadManifest(url = './assets/decorations/manifest.json') {
  if (manifest) return manifest;
  const r = await fetch(url); manifest = (await r.json()) as Manifest;
  base = url.replace(/manifest\.json$/, '');
  manifest.assets.forEach((a) => byId.set(a.id, a));
  return manifest;
}
export const categories = () => manifest?.categories ?? [];
export const assetsIn = (cat: string) => manifest?.assets.filter((a) => a.cat === cat) ?? [];
export const assetMeta = (id: string) => byId.get(id);
export const assetURL = (a: AssetMeta) => base + a.file;
/** Subscribe to "an image finished loading" so canvases can redraw. */
export function onAssetLoad(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

export function loadAsset(id: string): Promise<HTMLImageElement> | null {
  const a = byId.get(id); if (!a) return null;
  const have = imgs.get(id); if (have) return Promise.resolve(have);
  let p = waiting.get(id);
  if (!p) {
    p = new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => { imgs.set(id, im); listeners.forEach((f) => f()); res(im); }; im.onerror = rej; im.src = assetURL(a); });
    waiting.set(id, p);
  }
  return p;
}
/** Image if already decoded; otherwise starts loading and returns undefined. */
export function assetImage(id: string) { const im = imgs.get(id); if (!im) void loadAsset(id); return im; }
export async function ensureAssets(ids: string[]) { await Promise.all(ids.map((i) => loadAsset(i)).filter(Boolean).map((p) => p!.catch(() => null))); }
export function preloadCategory(cat: string) { assetsIn(cat).forEach((a) => void loadAsset(a.id)); }
