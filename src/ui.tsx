import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { SoundButton } from './SoundPanel';
import { drawWallpaper } from './engine/wallpaper';

let wallURL = '';
export const wall = () => { if (!wallURL) { try { wallURL = drawWallpaper(1000, 1400, 1.4).toDataURL('image/jpeg', 0.86); } catch { wallURL = ''; } } return wallURL; };

export function useCountdown(active: boolean, from = 90) {
  const [t, setT] = useState(from);
  useEffect(() => { setT(from); }, [active, from]);
  useEffect(() => { if (!active) return; const id = setInterval(() => setT((v) => v - 1), 1000); return () => clearInterval(id); }, [active]);
  return t;
}
export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;


export function Machine({ children, time, className = '' }: { children: ReactNode; time?: number | null; className?: string }) {
  return (
    <div className={`machine ${className}`}>
      <div className="wall" aria-hidden><i className="wall-img" style={{ backgroundImage: `url(${wall()})` }} /><i className="wall-sheen" /></div>
      <Floaties />
      <div className="topbar">
        {time == null ? <div className="tb-empty" /> : <div className={`timebox ${time <= 0 ? 'bonus' : ''}`}><i>Time</i><b>{time > 0 ? time : '∞'}</b></div>}
        <div className="minilogo"><Puff text="My PURIKURA♡" v="pink" /></div>
        <SoundButton />
      </div>
      <div className="stage">{children}</div>
    </div>
  );
}

/** Slow drifting, squishy (ぽよぽよ) hearts / pearls / bubbles behind everything. CSS-only, edge-biased. */
const FLOAT_KINDS = ['heart', 'pearl', 'bubble', 'star', 'heart', 'bubble'] as const;
export function Floaties({ n = 14, className = '' }: { n?: number; className?: string }) {
  const items = useMemo(() => Array.from({ length: n }, (_, i) => {
    const edge = i % 5 !== 4; // most float near the sides so the sheet stays clear
    const left = edge ? (i % 2 ? 2 + Math.random() * 20 : 78 + Math.random() * 20) : 25 + Math.random() * 50;
    return { k: FLOAT_KINDS[i % FLOAT_KINDS.length], left, size: 14 + Math.random() * (edge ? 26 : 14), dur: 22 + Math.random() * 18, delay: -Math.random() * 40,
      sway: 8 + Math.random() * 18, bob: 2.2 + Math.random() * 1.6, op: edge ? 0.55 + Math.random() * 0.35 : 0.3 + Math.random() * 0.2 };
  }), [n]);
  return <div className={`floaties ${className}`} aria-hidden>{items.map((f, i) =>
    <span key={i} className="fl" style={{ left: `${f.left}%`, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, opacity: f.op, '--sway': `${f.sway}px` } as React.CSSProperties}>
      <i className={`fl-${f.k}`} style={{ width: f.size, height: f.size, animationDuration: `${f.bob}s`, animationDelay: `${-Math.random() * 3}s` }} />
    </span>)}</div>;
}

export function Voice({ jp, en }: { jp: string; en: string }) { return <div className="voice">{jp}<small>{en}</small></div>; }

export function Burst({ x, y, onDone }: { x: number; y: number; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 950); return () => clearTimeout(t); }, [onDone]);
  const hearts = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2, d = 90 + Math.random() * 70;
    return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 30, rot: (Math.random() - 0.5) * 120, c: ['#ff2e93', '#fff', '#ffc6e0', '#ffd34d'][i % 4] };
  }), []);
  return <div className="burst" style={{ left: x, top: y }}>{hearts.map((h, i) =>
    <i key={i} style={{ '--dx': `${h.dx}px`, '--dy': `${h.dy}px`, '--rot': `${h.rot}deg`, '--c': h.c } as React.CSSProperties} />)}</div>;
}

export function Twinkles({ n = 10 }: { n?: number }) {
  const pts = useMemo(() => Array.from({ length: n }, () => ({ l: Math.random() * 94, t: Math.random() * 90, d: Math.random() * 1.8, s: 14 + Math.random() * 18 })), [n]);
  return <>{pts.map((p, i) => <div key={i} className="twinkle" style={{ left: `${p.l}vw`, top: `${p.t}vh`, animationDelay: `${p.d}s`, width: p.s, height: p.s }} />)}</>;
}
export function Toast({ msg }: { msg: string | null }) { return msg ? <div className="toast" role="status">{msg}</div> : null; }

export const Icon = {
  undo: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>,
  redo: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>,
  trash: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>,
  dup: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>,
  front: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>,
  camera: <svg viewBox="0 0 24 24" width="46" height="46" fill="#fff"><path d="M9 4h6l1.5 2H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.5z"/><circle cx="12" cy="13" r="4.2" fill="#ff2e93"/><circle cx="12" cy="13" r="2" fill="#fff"/></svg>,
};

/** Puffy 3D jelly lettering: extrusion → hot-pink outline → white rim → gradient fill with top gloss. */
export type PuffV = 'pink' | 'white' | 'chrome' | 'glitter' | 'neon' | 'holo' | 'onpink';
export function Puff({ text, v = 'pink', className = '' }: { text: string; v?: PuffV; className?: string }) {
  return <span className={`pf pf-${v} ${className}`}>
    <span className="sr">{text}</span>
    <span className="pf-ex" aria-hidden>{text}</span><span className="pf-out" aria-hidden>{text}</span>
    <span className="pf-rim" aria-hidden>{text}</span><span className="pf-fill" aria-hidden>{text}</span>
  </span>;
}
