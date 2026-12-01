import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Machine, Icon, useCountdown, Puff } from './ui';
import { getLayout, LAYOUT_INFO } from './engine/layouts';
import { THEMES, themeSwatch } from './engine/themes';
import { stickerImage } from './engine/stickers';
import { categories, assetsIn, assetURL, assetMeta, onAssetLoad, preloadCategory, type AssetMeta } from './engine/assets';
import { renderBase, renderItems, itemSize, hitTest } from './engine/render';
import { autoDecorate, uid } from './engine/autoDeco';
import { drawText, TEXT_STYLES } from './engine/text';
import { drawDoodle } from './engine/doodle';
import { PRESETS } from './engine/enhance';
import { loadFonts } from './engine/fonts';
import { mk, ctx2d, deg, clamp } from './engine/util';
import { sfx } from './audio';
import type { Deco, FrameKind, LayoutId, PresetId, SheetState, TextDeco, ThemeId } from './engine/types';

type Tab = 'stamp' | 'text' | 'pen' | 'filter';
const PENS = [
  { color: '#ffffff', glow: '#ff2e93', name: 'Neon white' }, { color: '#ff2e93', glow: '#ffffff', name: 'Hot pink' }, { color: '#141014', glow: '#ffffff', name: 'Black' },
  { color: '#fff36b', glow: '#ff2e93', name: 'Lemon' }, { color: '#c9a7ff', glow: '#ffffff', name: 'Lilac' }, { color: '#7fd3ff', glow: '#ffffff', name: 'Sky' },
];
const WIDTHS = [8, 14, 22];
const FILLS = ['#ffffff', '#ff2e93', '#ff8cc6', '#141014', '#fff36b', '#c9a7ff', '#7fd3ff', '#ff3b3b'];
const LINES = ['#ff2e93', '#ffffff', '#141014', '#99004a', '#7d5cff', '#ffcc33'];
const EN = ['BESTIES FOREVER', 'LOVE U', 'XOXO', 'CUTIES', 'GIRLS NIGHT', 'BFF 4EVER', 'MY GIRLS', 'SO CUTE!', 'SLAY!', 'SWEET MEMORIES', 'PRETTY GIRLS', 'OMG!'];
const JP = ['最強ギャル', 'ずっ友♡', 'まぢらぶ', 'だいすき', '姫♡', 'あげぽよ', 'うちら最強', '盛れた〜', 'かわいすぎ!'];

export function regenerate(s: SheetState, patch: Partial<SheetState>): SheetState {
  const n = { ...s, ...patch }; const manual = s.items.filter((d) => !d.auto); let moved = manual;
  if (patch.layout && patch.layout !== s.layout) {
    const a = getLayout(s.layout), b = getLayout(patch.layout); const k = Math.min(b.W / a.W, b.H / a.H);
    moved = manual.map((d) => ({ ...d, x: (d.x / a.W) * b.W, y: (d.y / a.H) * b.H, scale: d.scale * (k < 1 ? Math.max(k, 0.6) : 1) }));
  }
  return { ...n, items: [...autoDecorate(n.theme, n.layout, n.seed, n.names), ...moved] };
}

export function Studio({ sheet, setSheet, onDone, onBack }: { sheet: SheetState; setSheet: (s: SheetState) => void; onDone: () => void; onBack: () => void }) {
  const L = getLayout(sheet.layout), T = THEMES[sheet.theme];
  const wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const [cssW, setCssW] = useState(360);
  const [tab, setTab] = useState<Tab>('stamp');
  const [cat, setCat] = useState<string>('text');
  const [sel, setSel] = useState<string | null>(null);
  const [pen, setPen] = useState(0), [penW, setPenW] = useState(1);
  const [draft, setDraft] = useState('');
  const [tStyle, setTStyle] = useState(0);
  const [, force] = useState(0);
  const time = useCountdown(true, 120);
  const items = useRef<Deco[]>(sheet.items); items.current = sheet.items;
  const past = useRef<Deco[][]>([]), future = useRef<Deco[][]>([]);
  const base = useRef<HTMLCanvasElement | null>(null);
  const live = useRef<{ mode: 'none' | 'move' | 'rs' | 'rot' | 'pinch' | 'pen'; ox?: number; oy?: number; a0?: number; d0?: number; s0?: number; r0?: number; stroke?: [number, number][]; dirty?: boolean }>({ mode: 'none' });
  const ptrs = useRef(new Map<number, [number, number]>());
  const selRef = useRef<string | null>(null); selRef.current = sel;

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const fit = () => { const maxH = window.innerHeight * (window.innerWidth >= 900 ? 0.82 : 0.62); setCssW(Math.round(Math.min(el.clientWidth - 30, (maxH * L.W) / L.H))); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, [L.W, L.H]);
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const pxW = Math.round(cssW * dpr), pxH = Math.round(((cssW * L.H) / L.W) * dpr), k = pxW / L.W;

  const draw = useCallback(() => {
    const c = cv.current; if (!c || !base.current) return; const x = ctx2d(c);
    x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(base.current, 0, 0);
    x.setTransform(k, 0, 0, k, 0, 0); renderItems(x, items.current);
    const st = live.current.stroke;
    if (st && st.length > 1) { const p = PENS[pen]; drawDoodle(x, { id: '', kind: 'doodle', strokes: [st], color: p.color, glow: p.glow, width: WIDTHS[penW], w: 0, h: 0, x: 0, y: 0, rot: 0, scale: 1 }); }
    const s = items.current.find((d) => d.id === selRef.current);
    if (s) {
      const { w, h } = itemSize(s); const hw = (w * s.scale) / 2 + 8, hh = (h * s.scale) / 2 + 8, u = L.W / cssW, r = 14 * u;
      x.save(); x.translate(s.x, s.y); x.rotate(deg(s.rot));
      x.shadowColor = 'rgba(255,46,147,.6)'; x.shadowBlur = 10 * u; x.lineWidth = 3 * u; x.strokeStyle = '#fff'; x.strokeRect(-hw, -hh, hw * 2, hh * 2); x.shadowBlur = 0;
      x.setLineDash([8 * u, 6 * u]); x.strokeStyle = '#ff2e93'; x.lineWidth = 2 * u; x.strokeRect(-hw, -hh, hw * 2, hh * 2); x.setLineDash([]);
      x.strokeStyle = '#fff'; x.lineWidth = 3 * u; x.beginPath(); x.moveTo(0, -hh); x.lineTo(0, -hh - 30 * u); x.stroke();
      const dot = (cx: number, cy: number, fill: string) => { x.fillStyle = fill; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 3 * u; x.stroke(); };
      dot(0, -hh - 30 * u, '#ff2e93'); x.strokeStyle = '#fff'; x.lineWidth = 2.5 * u; x.beginPath(); x.arc(0, -hh - 30 * u, r * 0.5, -0.2, 4.4); x.stroke();
      for (const [cx, cy] of [[hw, -hh], [hw, hh], [-hw, hh]]) { dot(cx, cy, '#ffffff'); x.fillStyle = '#ff2e93'; x.beginPath(); x.arc(cx, cy, r * 0.45, 0, 7); x.fill(); }
      dot(-hw, -hh, '#3a1430'); x.beginPath(); x.moveTo(-hw - r * 0.4, -hh - r * 0.4); x.lineTo(-hw + r * 0.4, -hh + r * 0.4); x.moveTo(-hw + r * 0.4, -hh - r * 0.4); x.lineTo(-hw - r * 0.4, -hh + r * 0.4); x.stroke();
      x.restore();
    }
  }, [k, pen, penW, L.W, cssW]);

  useEffect(() => {
    const b = mk(pxW, pxH), x = ctx2d(b); x.scale(k, k); renderBase(x, sheet, k); base.current = b; draw();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet.theme, sheet.layout, sheet.preset, sheet.seed, sheet.photos, sheet.frame, pxW, pxH]);
  useEffect(() => { draw(); }, [sheet.items, sel, draw]);
  useEffect(() => onAssetLoad(() => draw()), [draw]);
  useEffect(() => { preloadCategory(cat); }, [cat]);

  const commit = (next: Deco[]) => { past.current.push(sheet.items); if (past.current.length > 60) past.current.shift(); future.current = []; setSheet({ ...sheet, items: next }); };
  const undo = () => { const prev = past.current.pop(); if (!prev) return; sfx.undo(); future.current.push(sheet.items); setSheet({ ...sheet, items: prev }); setSel(null); };
  const redo = () => { const nx = future.current.pop(); if (!nx) return; sfx.pop(-3); past.current.push(sheet.items); setSheet({ ...sheet, items: nx }); setSel(null); };
  const selected = sheet.items.find((d) => d.id === sel) ?? null;
  const patchSel = (f: (d: Deco) => Deco, record = true) => { if (!selected) return; const next = sheet.items.map((d) => (d.id === sel ? f(d) : d)); if (record) commit(next); else setSheet({ ...sheet, items: next }); };

  const toSheet = (e: React.PointerEvent): [number, number] => { const r = cv.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * L.W, ((e.clientY - r.top) / r.height) * L.H]; };
  const handles = (s: Deco) => {
    const { w, h } = itemSize(s); const hw = (w * s.scale) / 2 + 8, hh = (h * s.scale) / 2 + 8, a = deg(s.rot), c = Math.cos(a), sn = Math.sin(a);
    const at = (lx: number, ly: number) => [s.x + lx * c - ly * sn, s.y + lx * sn + ly * c];
    const u = L.W / cssW;
    return { del: at(-hw, -hh), rot: at(0, -hh - 30 * u), corners: [at(hw, -hh), at(hw, hh), at(-hw, hh)] };
  };
  const upd = (id: string, f: (d: Deco) => Deco) => { items.current = items.current.map((d) => (d.id === id ? f(d) : d)); live.current.dirty = true; draw(); };

  const down = (e: React.PointerEvent) => {
    cv.current!.setPointerCapture(e.pointerId); const p = toSheet(e); ptrs.current.set(e.pointerId, p); const u = L.W / cssW;
    if (tab === 'pen') { live.current = { mode: 'pen', stroke: [p] }; return; }
    const s = items.current.find((d) => d.id === selRef.current);
    if (ptrs.current.size === 2 && s) { const [a, b] = [...ptrs.current.values()]; live.current = { mode: 'pinch', d0: Math.hypot(b[0] - a[0], b[1] - a[1]), a0: Math.atan2(b[1] - a[1], b[0] - a[0]), s0: s.scale, r0: s.rot }; return; }
    if (s) {
      const hd = handles(s);
      if (Math.hypot(p[0] - hd.del[0], p[1] - hd.del[1]) < 24 * u) { sfx.remove(); commit(items.current.filter((d) => d.id !== s.id)); setSel(null); return; }
      if (Math.hypot(p[0] - hd.rot[0], p[1] - hd.rot[1]) < 24 * u) { live.current = { mode: 'rot', a0: Math.atan2(p[1] - s.y, p[0] - s.x), r0: s.rot }; return; }
      if (hd.corners.some((c) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 24 * u)) { live.current = { mode: 'rs', d0: Math.hypot(p[0] - s.x, p[1] - s.y), s0: s.scale }; return; }
    }
    const hit = hitTest(items.current, p[0], p[1], 6 * u);
    if (hit) { setSel(hit.id); selRef.current = hit.id; live.current = { mode: 'move', ox: p[0] - hit.x, oy: p[1] - hit.y }; draw(); if (hit.kind === 'text') { setTab((t) => (t === 'stamp' || t === 'filter' ? 'text' : t)); } }
    else { setSel(null); live.current = { mode: 'none' }; }
  };
  const move = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId)) return; const p = toSheet(e); ptrs.current.set(e.pointerId, p); const m = live.current; const id = selRef.current;
    if (m.mode === 'pen') { const l = m.stroke![m.stroke!.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 3) { m.stroke!.push(p); draw(); } return; }
    if (!id) return;
    if (m.mode === 'move') { upd(id, (d) => ({ ...d, x: p[0] - m.ox!, y: p[1] - m.oy! })); sfx.drag(); }
    if (m.mode === 'rs') upd(id, (d) => ({ ...d, scale: clamp((m.s0! * Math.hypot(p[0] - d.x, p[1] - d.y)) / m.d0!, 0.15, 6) }));
    if (m.mode === 'rot') upd(id, (d) => { const a = Math.atan2(p[1] - d.y, p[0] - d.x); let r = m.r0! + ((a - m.a0!) * 180) / Math.PI; const snap = Math.round(r / 45) * 45; if (Math.abs(r - snap) < 4) r = snap; return { ...d, rot: r }; });
    if (m.mode === 'pinch' && ptrs.current.size >= 2) { const [a, b] = [...ptrs.current.values()]; const dd = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); upd(id, (d) => ({ ...d, scale: clamp((m.s0! * dd) / m.d0!, 0.2, 6), rot: m.r0! + ((ang - m.a0!) * 180) / Math.PI })); }
  };
  const up = (e: React.PointerEvent) => {
    ptrs.current.delete(e.pointerId); const m = live.current;
    if (m.mode === 'pen' && m.stroke && m.stroke.length > 1) {
      const xs = m.stroke.map((q) => q[0]), ys = m.stroke.map((q) => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const P = PENS[pen];
      const d: Deco = { id: uid(), kind: 'doodle', strokes: [m.stroke.map(([a, b]) => [a - cx, b - cy])], color: P.color, glow: P.glow, width: WIDTHS[penW], w: Math.max(10, x1 - x0), h: Math.max(10, y1 - y0), x: cx, y: cy, rot: 0, scale: 1 };
      live.current = { mode: 'none' }; sfx.pop(7); commit([...items.current, d]); return;
    }
    if (m.dirty && ptrs.current.size === 0) { live.current = { mode: 'none' }; commit(items.current.slice()); return; }
    if (ptrs.current.size === 0) live.current = { mode: 'none' };
  };

  const center = () => { const r = cv.current?.getBoundingClientRect(); const vy = r ? clamp((window.innerHeight * 0.4 - r.top) / r.height, 0.15, 0.85) : 0.5; return { x: L.W * (0.38 + Math.random() * 0.24), y: L.H * vy }; };
  const addAsset = (a: AssetMeta) => {
    if (a.kind === 'frame' && a.frame) { sfx.sparkle(); setSheet({ ...sheet, frame: a.frame as FrameKind }); return; }
    const c = center(); const d: Deco = { id: uid(), kind: 'sticker', sticker: a.id, ...c, rot: a.kind === 'sticker' ? (Math.random() - 0.5) * 20 : (Math.random() - 0.5) * 10, scale: 1, size: L.W * a.size };
    if (/spark|twinkle|star|glitter|diamond/i.test(a.id)) sfx.sparkle(); else sfx.pop(Math.floor(Math.random() * 5));
    commit([...sheet.items, d]); setSel(d.id);
  };
  const back = () => { if (!selected) return; const i = sheet.items.findIndex((d) => d.id === sel); if (i <= 0) return; const n = sheet.items.slice(); [n[i - 1], n[i]] = [n[i], n[i - 1]]; commit(n); };
  const fwd = () => { if (!selected) return; const i = sheet.items.findIndex((d) => d.id === sel); if (i >= sheet.items.length - 1) return; const n = sheet.items.slice(); [n[i + 1], n[i]] = [n[i], n[i + 1]]; commit(n); };
  const addText = async (text: string) => {
    if (!text.trim()) return; await loadFonts(text); const st = TEXT_STYLES[tStyle]; const c = center(); sfx.text();
    const d: TextDeco = { id: uid(), kind: 'text', text, style: st.id, fill: st.fill, line: st.line, glow: st.glow, ...c, rot: (Math.random() - 0.5) * 12, scale: 1, size: L.W * 0.07 };
    commit([...sheet.items, d]); setSel(d.id); setDraft('');
  };
  const setStyle = (i: number) => { setTStyle(i); if (selected?.kind === 'text') { const st = TEXT_STYLES[i]; patchSel((d) => ({ ...d, style: st.id, fill: st.fill, line: st.line, glow: st.glow } as TextDeco)); } };
  const editText = async (v: string) => { if (selected?.kind !== 'text') { setDraft(v); return; } await loadFonts(v); patchSel((d) => ({ ...d, text: v } as TextDeco), false); };
  const dup = () => { if (!selected) return; sfx.pop(5); const d = { ...selected, id: uid(), x: selected.x + 40, y: selected.y + 40, auto: false } as Deco; commit([...sheet.items, d]); setSel(d.id); };
  const del = () => { if (!selected) return; sfx.remove(); commit(sheet.items.filter((d) => d.id !== sel)); setSel(null); };

  // ---- PC: keyboard shortcuts + mouse-wheel resize/rotate ----
  const keys = useRef({ undo, redo, del, dup, patchSel, deselect: () => { setSel(null); selRef.current = null; }, has: !!selected });
  keys.current = { undo, redo, del, dup, patchSel, deselect: () => { setSel(null); selRef.current = null; }, has: !!selected };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const k = keys.current, mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) k.redo(); else k.undo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); k.redo(); return; }
      if (!k.has) return;
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); k.dup(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); k.del(); return; }
      if (e.key === 'Escape') { k.deselect(); return; }
      const step = e.shiftKey ? 40 : 8, mv: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (mv[e.key]) { e.preventDefault(); const [dx, dy] = mv[e.key]; k.patchSel((d) => ({ ...d, x: d.x + dx, y: d.y + dy })); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    const el = cv.current; if (!el) return; let idle: number | undefined;
    const onWheel = (e: WheelEvent) => {
      if (!keys.current.has) return; e.preventDefault();
      keys.current.patchSel((d) => (e.shiftKey || e.altKey ? { ...d, rot: d.rot + (e.deltaY + e.deltaX) * 0.15 } : { ...d, scale: clamp(d.scale * Math.exp(-e.deltaY * 0.0015), 0.15, 6) }), false);
      clearTimeout(idle); idle = window.setTimeout(() => keys.current.patchSel((d) => d, true), 350);
    };
    el.addEventListener('wheel', onWheel, { passive: false }); return () => { el.removeEventListener('wheel', onWheel); clearTimeout(idle); };
  }, []);
  const change = (patch: Partial<SheetState>) => { past.current.push(sheet.items); future.current = []; setSel(null); setSheet(regenerate(sheet, patch)); };

  const iconOf = (id: string) => { const a = assetMeta(id); return a ? assetURL(a) : stickerImage(id, 96).toDataURL(); };
  const styleThumbs = useMemo(() => TEXT_STYLES.map((st) => { const c = mk(220, 96), x = ctx2d(c); x.translate(110, 50); drawText(x, { id: '', kind: 'text', text: st.id === 'script' || st.id === 'neon' ? 'Love' : 'LOVE', style: st.id, fill: st.fill, line: st.line, glow: st.glow, size: 40, x: 0, y: 0, rot: 0, scale: 1 }); return c.toDataURL(); }), []);
  const themeThumbs = useMemo(() => Object.fromEntries((Object.keys(THEMES) as ThemeId[]).map((id) => [id, themeSwatch(id, 260, 140).toDataURL('image/jpeg', 0.85)])), []);
  void force;

  const lib = assetsIn(cat);
  const selTxt = selected?.kind === 'text' ? selected : null;
  const RAIL: [Tab, string, string, string][] = [['stamp', 'Stickers', 'スタンプ', 'gemHeart'], ['text', 'My text', 'もじ入力', 't_love'], ['pen', 'Pen', 'ペン', 'dHeart'], ['filter', 'Filter', '盛り・背景', 'sparkle']];
  return (
    <Machine time={time} className="studio">
      <div className="ed">
        <nav className="rail" aria-label="Tools">
          {RAIL.map(([id, en, jp, icon]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); if (id === 'pen') setSel(null); }}>
            <img src={iconOf(icon)} alt="" /><span className="pf-label">{en}</span><small>{jp}</small></button>)}
        </nav>
        <div className="ed-center">
          <div className={`canvas-wrap ${tab === 'pen' ? 'pen' : ''}`} ref={wrap}>
            <canvas ref={cv} width={pxW} height={pxH} style={{ width: cssW, height: (cssW * L.H) / L.W }}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
          </div>
          <div className="ed-bar">
            <button data-nosfx onClick={undo} disabled={!past.current.length}>{Icon.undo}Undo</button>
            <button data-nosfx onClick={redo} disabled={!future.current.length}>{Icon.redo}Redo</button>
            <button className="auto" data-nosfx onClick={() => { sfx.magic(); change({ seed: (Math.random() * 1e9) | 0, frame: 'theme' }); }}>✦ Auto</button>
          </div>
          {selected ? <div className="selbar">
            <label>Size<input type="range" min={0.3} max={3.5} step={0.01} value={selected.scale} onChange={(e) => patchSel((d) => ({ ...d, scale: +e.target.value }), false)} onPointerUp={() => commit(sheet.items.slice())} /></label>
            <label>Rotate<input type="range" min={-180} max={180} step={1} value={Math.round(((selected.rot + 540) % 360) - 180)} onChange={(e) => patchSel((d) => ({ ...d, rot: +e.target.value }), false)} onPointerUp={() => commit(sheet.items.slice())} /></label>
            <div className="sel-acts">
              <button data-nosfx onClick={dup} aria-label="Duplicate">{Icon.dup}</button>
              <button onClick={fwd} aria-label="Bring forward">{Icon.front}</button>
              <button onClick={back} aria-label="Send backward" className="flip">{Icon.front}</button>
              <button className="hot" data-nosfx onClick={del} aria-label="Delete">{Icon.trash}</button>
            </div>
          </div> : <p className="hint">{tab === 'pen' ? 'Draw right on the sheet ♡' : (matchMedia('(pointer:fine)').matches ? 'Click to add · drag to move · scroll = size, Shift+scroll = rotate · Delete / ⌘Z' : 'Tap a sticker to add · drag to move · pink handle spins & sizes · × deletes')}</p>}
        </div>
        <section className="ed-panel">
          {tab === 'stamp' && <>
            <div className="cats" role="tablist">{categories().map((c) =>
              <button key={c.id} role="tab" aria-selected={cat === c.id} className={`cat ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}><img src={iconOf(c.icon)} alt="" /><span className="pf-label">{c.name}</span></button>)}</div>
            <div className="lib-head"><span className="pf-label big">{categories().find((c) => c.id === cat)?.name}</span><small>{lib.length} items · tap to add</small></div>
            <div className={`stk-grid ${cat === 'text' || cat === 'handwriting' ? 'wide' : ''} ${cat === 'frames' ? 'frames' : ''}`}>{lib.map((a) =>
              <button key={a.id} className={`stk ${a.kind === 'frame' && sheet.frame === a.frame ? 'on' : ''}`} data-nosfx onClick={() => addAsset(a)} aria-label={a.name} title={a.name}><img src={assetURL(a)} alt="" loading="lazy" /></button>)}</div>
            {cat === 'frames' && <button className={`btn white sm ${sheet.frame === 'theme' ? 'on' : ''}`} style={{ marginTop: 10, width: '100%' }} onClick={() => setSheet({ ...sheet, frame: 'theme' })}>MIX frames (theme set)</button>}
          </>}
          {tab === 'text' && <>
            <div className="sub">{selTxt ? 'Edit selected text' : 'Write anything ♡'}</div>
            <div className="txt-in">
              <input value={selTxt ? selTxt.text : draft} maxLength={28} placeholder="Mia & Jade♡" onChange={(e) => editText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !selTxt) addText(draft); }} />
              {!selTxt && <button data-nosfx onClick={() => addText(draft)}>ADD</button>}
            </div>
            <div className="sub">Lettering</div>
            <div className="styles">{styleThumbs.map((src, i) => <button key={i} className={(selTxt ? selTxt.style === TEXT_STYLES[i].id : tStyle === i) ? 'on' : ''} onClick={() => setStyle(i)} title={TEXT_STYLES[i].name}><img src={src} alt={TEXT_STYLES[i].name} /><span>{TEXT_STYLES[i].jp}</span></button>)}</div>
            {selTxt && <>
              <div className="sub">Color</div>
              <div className="swatches">{FILLS.map((c) => <button key={c} className={`sw ${selTxt.fill === c ? 'on' : ''}`} style={{ background: c }} onClick={() => patchSel((d) => ({ ...d, fill: c } as TextDeco))} aria-label={c} />)}</div>
              <div className="sub">Outline</div>
              <div className="swatches">{LINES.map((c) => <button key={c} className={`sw ring ${selTxt.line === c ? 'on' : ''}`} style={{ borderColor: c }} onClick={() => patchSel((d) => ({ ...d, line: c, glow: c } as TextDeco))} aria-label={c} />)}</div>
              <label className="slider">Outline width<input type="range" min={0.3} max={1.8} step={0.05} value={selTxt.ow ?? 1} onChange={(e) => patchSel((d) => ({ ...d, ow: +e.target.value } as TextDeco), false)} onPointerUp={() => commit(sheet.items.slice())} /></label>
            </>}
            <div className="sub">English</div>
            <div className="cap-chips">{EN.map((c) => <button key={c} className="cap" data-nosfx onClick={() => addText(c)}>{c}</button>)}</div>
            <div className="sub">日本語</div>
            <div className="cap-chips">{[...new Set([...JP, ...T.captions.filter((c) => /[^\x00-\x7F]/.test(c)), ...T.notes])].map((c) => <button key={c} className="cap jp" data-nosfx onClick={() => addText(c)}>{c}</button>)}</div>
          </>}
          {tab === 'pen' && <>
            <div className="sub">Pen</div>
            <div className="swatches">{PENS.map((p, i) => <button key={i} className={`sw ${pen === i ? 'on' : ''}`} style={{ background: p.color, boxShadow: `0 0 0 2px #fff, 0 0 0 4px #ffb3d6, 0 0 12px ${p.glow}` }} onClick={() => setPen(i)} aria-label={p.name} />)}</div>
            <div className="sub">Size</div>
            <div className="chips left">{['S', 'M', 'L'].map((sz, i) => <button key={sz} className={`chip ${penW === i ? 'on' : ''}`} onClick={() => setPenW(i)}>{sz}</button>)}</div>
            <p className="hint left">Hand-drawn stamps live in Stickers → HANDWRITING.</p>
          </>}
          {tab === 'filter' && <>
            <div className="sub">Glow</div>
            <div className="presets">{(Object.keys(PRESETS) as PresetId[]).map((id) =>
              <button key={id} className={`preset ${sheet.preset === id ? 'on' : ''}`} onClick={() => setSheet({ ...sheet, preset: id })}>{PRESETS[id].name}<small>{PRESETS[id].desc}</small></button>)}</div>
            <div className="sub">Background theme</div>
            <div className="themes4">{(Object.keys(THEMES) as ThemeId[]).map((id) =>
              <button key={id} className={`theme-card ${sheet.theme === id ? 'on' : ''}`} onClick={() => change({ theme: id, frame: 'theme' })}><img src={themeThumbs[id]} alt="" /><span>{THEMES[id].name}</span></button>)}</div>
            <div className="sub">Layout</div>
            <div className="chips left">{(Object.keys(LAYOUT_INFO) as LayoutId[]).map((id) =>
              <button key={id} className={`chip ${sheet.layout === id ? 'on' : ''}`} onClick={() => change({ layout: id })}>{LAYOUT_INFO[id].name}</button>)}</div>
            <div className="sub">Reset</div>
            <div className="row2">
              <button className="btn white sm" onClick={() => commit(sheet.items.filter((d) => !d.auto))}>Clear auto deco</button>
              <button className="btn ghost sm" onClick={() => { commit([]); setSel(null); }}>Clear all</button>
            </div>
          </>}
        </section>
      </div>
      <div className="ed-actions">
        <button className="btn ghost sm" onClick={onBack}>Back</button>
        <button className="btn print" data-nosfx onClick={() => { setSel(null); selRef.current = null; sfx.finish(); onDone(); }}><Puff text="PRINT ♡" v="onpink" /><small>Print my purikura</small></button>
      </div>
    </Machine>
  );
}
