import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Machine, Floaties, wall, Twinkles, Toast, useCountdown, reducedMotion, Burst, Puff } from './ui';
import { unlockAudio, sfx } from './audio';
import { SoundButton } from './SoundPanel';
import { getLayout } from './engine/layouts';
import { renderSheet, prepareSheet } from './engine/render';
import { autoDecorate } from './engine/autoDeco';
import { makePlaceholder } from './engine/placeholder';
import { enhance, PRESETS } from './engine/enhance';
import { THEMES } from './engine/themes';
import { drawLanding } from './engine/landing';
import { stickerImage } from './engine/stickers';
import { drawText } from './engine/text';
import { mk, ctx2d } from './engine/util';
import type { PresetId, SheetState, ThemeId } from './engine/types';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const THEME_ORDER: ThemeId[] = ['heisei', 'black', 'y2k', 'angel'];
const stickerURL = (id: string, px = 160) => stickerImage(id, px).toDataURL();

/* ---------------- LANDING (ref #1–#5) ---------------- */
export function Landing({ fontsReady, theme, setTheme, onStart }: { fontsReady: boolean; theme: ThemeId; setTheme: (t: ThemeId) => void; onStart: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [art, setArt] = useState<string | null>(null);
  const [burst, setBurst] = useState<{ x: number; y: number } | null>(null);
  const [size, setSize] = useState({ w: 390, h: 800 });
  useEffect(() => {
    const fit = () => { const el = host.current; if (el) setSize({ w: Math.min(el.clientWidth, 520), h: el.clientHeight }); };
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit);
  }, []);
  useEffect(() => {
    if (!fontsReady) return; let alive = true;
    const t = setTimeout(() => { const c = drawLanding(theme, size.w, size.h, Math.min(window.devicePixelRatio || 1, 2.5)); if (alive) setArt(c.toDataURL('image/jpeg', 0.92)); }, 20);
    return () => { alive = false; clearTimeout(t); };
  }, [fontsReady, theme, size.w, size.h]);
  const start = (e: React.MouseEvent) => {
    unlockAudio(); sfx.start();
    const r = e.currentTarget.getBoundingClientRect(), pr = host.current!.getBoundingClientRect();
    setBurst({ x: r.left - pr.left + r.width / 2, y: r.top - pr.top + r.height / 2 }); setTimeout(onStart, 600);
  };
  const swipe = useRef<number | null>(null);
  const step = (d: number) => setTheme(THEME_ORDER[(THEME_ORDER.indexOf(theme) + d + 4) % 4]);
  return (
    <div className={`landing t-${theme}`} ref={host}
      onPointerDown={(e) => (swipe.current = e.clientX)} onPointerUp={(e) => { if (swipe.current != null && Math.abs(e.clientX - swipe.current) > 50) step(e.clientX < swipe.current ? 1 : -1); swipe.current = null; }}>
      <div className="land-bg" aria-hidden><i className="wall-img" style={{ backgroundImage: `url(${wall()})` }} /><Floaties n={16} className="land-bg-fl" /></div>
      <div className="land-art" style={{ width: size.w }}>{art ? <img src={art} alt="" draggable={false} /> : <div className="land-loading">♡</div>}<Floaties n={9} className="land-fl" /></div>
      <div className="land-ui" style={{ width: size.w }}>
        {theme === 'y2k'
          ? <button className="start-heart" data-nosfx onClick={start}><span className="hs"><i /></span><span className="lbl"><Puff text="START ♡" v="onpink" /></span><small>Camera access required</small></button>
          : <button className="start" data-nosfx onClick={start}><Puff text="START ♡" v="onpink" /><small>Camera access required</small></button>}
        <div className="land-themes" role="tablist" aria-label="Choose a look">
          {THEME_ORDER.map((id) => <button key={id} role="tab" aria-selected={theme === id} className={theme === id ? 'on' : ''} onClick={(e) => { e.stopPropagation(); setTheme(id); }}>{THEMES[id].name}</button>)}
        </div>
        <SoundButton className="land-sound" />
        <p className="land-fine">Photos never leave your phone ♡ 写真はどこにも送信されません</p>
        {burst && <Burst x={burst.x} y={burst.y} onDone={() => setBurst(null)} />}
      </div>
    </div>
  );
}

/* ---------------- THEME SELECT (ref #9) ---------------- */
export function ThemeSelect({ theme, setTheme, onApply, onBack }: { theme: ThemeId; setTheme: (t: ThemeId) => void; onApply: () => void; onBack: () => void }) {
  const [previews, setPreviews] = useState<Partial<Record<ThemeId, string>>>({});
  useEffect(() => {
    let alive = true;
    (async () => {
      const photos = [0, 1, 2, 3].map((i) => makePlaceholder(i, 480, 600));
      for (const id of THEME_ORDER) {
        await sleep(20); if (!alive) return;
        const c = renderSheet({ theme: id, layout: 'sheet', preset: 'kawaii', seed: 9, names: '', frame: 'theme', photos, items: autoDecorate(id, 'sheet', 9) }, 0.22);
        setPreviews((p) => ({ ...p, [id]: c.toDataURL('image/jpeg', 0.85) }));
      }
    })();
    return () => { alive = false; };
  }, []);
  return (
    <Machine>
      <h1 className="ptitle"><Puff text="Choose a Theme ♡" v="pink" /></h1>
      <div className="theme-pick">
        {THEME_ORDER.map((id) => <button key={id} className={theme === id ? 'on' : ''} onClick={() => setTheme(id)}>
          <span className="tp-img">{previews[id] ? <img src={previews[id]} alt="" /> : null}</span>
          <b><Puff text={THEMES[id].name} v={id === 'black' ? 'chrome' : id === 'y2k' ? 'holo' : id === 'angel' ? 'white' : 'pink'} /></b><small>{THEMES[id].tagline}</small>
        </button>)}
      </div>
      <button className="btn" onClick={onApply}><Puff text="Apply Theme ♡" v="onpink" /></button>
      <button className="btn ghost" onClick={onBack}>Back</button>
    </Machine>
  );
}

/* ---------------- CAMERA + COUNTDOWN (ref #6, #7) ---------------- */
const POSES = [
  { jp: 'ギャルピース✌', en: 'Gyaru peace — flip it upside down!' }, { jp: 'ほっぺハート', en: 'Heart hands by your cheek' },
  { jp: 'ちゅー顔♡', en: 'Pouty kiss face' }, { jp: '変顔タイム!', en: 'Silly face time' }, { jp: 'みんなでハート', en: 'One big heart together' },
  { jp: 'ねこポーズ', en: 'Cat paws, nya~' }, { jp: 'くっついて〜', en: 'Squish together!' },
];
function useNumberArt() {
  return useMemo(() => Object.fromEntries(['3', '2', '1'].map((n) => {
    const c = mk(360, 360), x = ctx2d(c); x.translate(180, 170);
    drawText(x, { id: '', kind: 'text', text: n, style: 'puffy', size: 240, fill: '#ff4fa3', line: '#c4005f', x: 0, y: 0, rot: 0, scale: 1 }); return [n, c.toDataURL()];
  })), []);
}
export function Camera({ shots, setShots, retake, preset, setPreset, onDone, onCancel }: {
  shots: (HTMLCanvasElement | null)[]; setShots: (s: (HTMLCanvasElement | null)[]) => void; retake: number | null;
  preset: PresetId; setPreset: (p: PresetId) => void; onDone: () => void; onCancel: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null), demoCv = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'loading' | 'live' | 'demo'>('loading');
  const [variant, setVariant] = useState(retake ?? 0);
  const [pose, setPose] = useState<{ i: number; p: (typeof POSES)[number] } | null>(null);
  const [count, setCount] = useState<string>('');
  const [flash, setFlash] = useState(0);
  const [running, setRunning] = useState(false);
  const [cur, setCur] = useState<number>(retake ?? Math.max(0, shots.findIndex((x) => !x)));
  const [popped, setPopped] = useState<number | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const cancelled = useRef(false);
  const nums = useNumberArt();
  const deco = useMemo(() => ({ bow: stickerURL('satinBow', 200), heart: stickerURL('rhinestoneHeart', 120), gem: stickerURL('gemHeart', 120), sparkle: stickerURL('sparkle', 100) }), []);
  const thumbs = useMemo(() => shots.map((s) => s?.toDataURL('image/jpeg', 0.6) ?? null), [shots]);
  const time = useCountdown(true, 90);

  useEffect(() => {
    cancelled.current = false; let stream: MediaStream | null = null; let alive = true;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera api');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
        if (!alive) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!; v.srcObject = stream; await v.play().catch(() => {});
        if (!v.videoWidth) await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
        setMode('live');
      } catch { if (alive) setMode('demo'); }
    })();
    return () => { alive = false; cancelled.current = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  useEffect(() => { if (mode !== 'demo') return; const c = demoCv.current; if (!c) return; c.width = 480; c.height = 600; c.getContext('2d')!.drawImage(makePlaceholder(variant, 480, 600), 0, 0); }, [mode, variant]);

  const capture = (v: number): HTMLCanvasElement => {
    const el = video.current;
    if (mode !== 'live' || !el || !el.videoWidth) return makePlaceholder(v);
    const vw = el.videoWidth, vh = el.videoHeight, ar = 4 / 5; let sw, sh; if (vw / vh > ar) { sh = vh; sw = vh * ar; } else { sw = vw; sh = vw / ar; }
    const W = Math.min(1080, Math.round(sw)), H = Math.round(W / ar), c = mk(W, H), x = ctx2d(c);
    x.translate(W, 0); x.scale(-1, 1); x.drawImage(el, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, W, H); return c;
  };
  const run = async () => {
    unlockAudio(); setRunning(true);
    const targets = retake != null ? [retake] : [0, 1, 2, 3];
    const next = shots.slice(); const poses = [...POSES].sort(() => Math.random() - 0.5);
    for (const [k, i] of targets.entries()) {
      const v = retake != null ? (retake + 1 + Math.floor(Math.random() * 3)) % 4 : i;
      setCur(i); setVariant(v); setBanner(k === 0 ? 'READY? ♡' : 'NEXT! ♡'); await sleep(900); setBanner(null);
      setPose({ i, p: poses[k] }); await sleep(1100);
      for (const [j, n] of ['3', '2', '1'].entries()) { if (cancelled.current) return; setCount(n); sfx.count(3 - j); await sleep(1000); }
      if (cancelled.current) return;
      setCount('cheese'); setFlash((f) => f + 1); sfx.shutter();
      next[i] = capture(v); setShots(next.slice()); setPopped(i);
      setTimeout(() => sfx.sparkle(), 380);
      await sleep(750); setCount(''); setPopped(null);
    }
    setPose(null); setBanner('PERFECT! ♡'); sfx.finish(); await sleep(1100); onDone();
  };
  const done = shots.filter(Boolean).length;
  const presets = Object.keys(PRESETS) as PresetId[];
  return (
    <Machine time={time} className="camera-screen">
      <div className="cam">
        <div className="cam-head">
          <Puff text={`PHOTO ${Math.min(cur + 1, 4)}/4`} v="white" />
          <div className="progress">{[0, 1, 2, 3].map((i) => <i key={i} className={thumbs[i] ? 'on' : i === cur ? 'now' : ''} />)}</div>
        </div>
        <div className="cam-main">
          <div className={`viewer p-${preset}`}>
            <video ref={video} playsInline muted autoPlay className={mode === 'live' ? '' : 'hidden'} />
            {mode === 'demo' && <canvas ref={demoCv} className="live" />}
            {mode === 'loading' && <div className="cam-msg">カメラ起動中… ♡<small>Starting camera</small></div>}
            {mode === 'demo' && <span className="demo-pill">DEMO · camera unavailable here, using sample photos</span>}
            <i className="viewer-gloss" />
            {banner && <div className="banner" key={banner + cur}><Puff text={banner} v="pink" /></div>}
            {pose && !count && !banner && <div className="pose" key={`pose${pose.i}`}>{pose.p.jp}<small>{pose.p.en}</small></div>}
            {count && <div className="cd">
              <img className="cd-bow" src={deco.bow} alt="" /><img className="cd-h1" src={deco.heart} alt="" /><img className="cd-h2" src={deco.gem} alt="" /><img className="cd-sp" src={deco.sparkle} alt="" />
              {count === 'cheese' ? <span className="cd-cheese">はい、チーズ♡</span> : <img className="cd-num" key={count} src={nums[count]} alt={count} />}
              {count !== 'cheese' && <span className="cd-ready">Get ready! ♡</span>}
            </div>}
            <div className={`flash ${flash ? 'go' : ''}`} key={`flash${flash}`} />
          </div>
          <div className="slots" aria-label="Your 4 photos">{[0, 1, 2, 3].map((i) => {
            const st = thumbs[i] ? 'done' : i === cur ? 'now' : 'empty';
            return <div key={i} className={`slot ${st} ${retake != null && i !== retake ? 'dim' : ''}`}>
              {thumbs[i] ? <img src={thumbs[i]!} alt={`photo ${i + 1}`} /> : <span className="slot-ph"><Puff text={String(i + 1)} v={st === 'now' ? 'pink' : 'white'} /><small>{st === 'now' ? 'NOW!' : '♡'}</small></span>}
              {thumbs[i] && <span className="check" aria-hidden>✓</span>}
              {st === 'now' && thumbs[i] && <span className="now-tag">NOW</span>}
              {popped === i && <span className="pop" aria-hidden>{[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <i key={k} style={{ '--a': `${k * 45}deg` } as React.CSSProperties} />)}</span>}
            </div>; })}</div>
        </div>
        <div className="cam-bar">
          <span className="cam-count"><Puff text={`${done}/4`} v="chrome" /></span>
          <button className="shutter-btn" disabled={running || mode === 'loading'} onClick={run} aria-label="Take 4 photos"><i /></button>
          <button className="cam-preset" onClick={() => setPreset(presets[(presets.indexOf(preset) + 1) % 3])} aria-label="Glow preset">
            <img src={deco.sparkle} alt="" /><span>{PRESETS[preset].name}</span>
          </button>
        </div>
      </div>
      <p className="cam-hint">{running ? 'Smile! 3 seconds each ♡' : retake != null ? `Retake photo ${retake + 1} ♡` : 'Tap the shutter — 4 photos in a row ♡'}</p>
      {!running && <button className="btn ghost" onClick={onCancel}>Back</button>}
    </Machine>
  );
}

/* ---------------- REVIEW ---------------- */
export function Review({ shots, setShots, preset, setPreset, onRetake, onNext }: {
  shots: HTMLCanvasElement[]; setShots: (s: HTMLCanvasElement[]) => void; preset: PresetId; setPreset: (p: PresetId) => void; onRetake: (i: number) => void; onNext: () => void;
}) {
  const [compare, setCompare] = useState(false);
  const imgs = useMemo(() => shots.map((s) => (compare ? s : enhance(s, preset, 400, 500)).toDataURL('image/jpeg', 0.85)), [shots, preset, compare]);
  const onFiles = async (files: FileList | null) => {
    if (!files) return; const next = shots.slice();
    for (const [k, f] of [...files].slice(0, 4).entries()) {
      const bmp = await createImageBitmap(f); const c = document.createElement('canvas'); const s = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
      c.width = bmp.width * s; c.height = bmp.height * s; c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height); next[k] = c;
    }
    setShots(next);
  };
  return (
    <Machine>
      <h1 className="ptitle small"><Puff text="Check your photos ♡" v="white" /></h1>
      <div className="card">
        <div className="grid4">{imgs.map((src, i) =>
          <div className="shot" key={i}><img src={src} alt={`photo ${i + 1}`} /><span className="n">{i + 1}</span>
            <button className="retake" onClick={() => onRetake(i)}>↻ Retake</button></div>)}</div>
      </div>
      <div className="card">
        <div className="sub center">Glow · 盛りレベル</div>
        <div className="presets">{(Object.keys(PRESETS) as PresetId[]).map((p) =>
          <button key={p} className={`preset ${preset === p ? 'on' : ''}`} onClick={() => setPreset(p)}>
            {PRESETS[p].name}{p === 'kawaii' && <span className="def">default</span>}<small>{PRESETS[p].desc}</small></button>)}</div>
        <p className="hold"><button className="chip" onPointerDown={() => setCompare(true)} onPointerUp={() => setCompare(false)} onPointerLeave={() => setCompare(false)}>Hold to see original</button></p>
        <label className="lib">Use photos from my library instead<input type="file" accept="image/*" multiple onChange={(e) => onFiles(e.target.files)} /></label>
      </div>
      <button className="btn" onClick={onNext}><Puff text="Decorate ♡" v="onpink" /><small>らくがきへ</small></button>
    </Machine>
  );
}

/* ---------------- PRINT (ref #11) ---------------- */
type Phase = 'prep' | 'start' | 'eject' | 'done';
const EJECT_MS = 4400;
export function useSheetExport(sheet: SheetState | null) {
  const [out, setOut] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    setOut(null); if (!sheet) return;
    let alive = true, url = '';
    const t = setTimeout(async () => { await prepareSheet(sheet); if (!alive) return; renderSheet(sheet, 1).toBlob((b) => { if (!b || !alive) return; url = URL.createObjectURL(b); setOut({ blob: b, url }); }, 'image/png'); }, 80);
    return () => { alive = false; clearTimeout(t); if (url) URL.revokeObjectURL(url); };
  }, [sheet]);
  return out;
}
export function Print({ sheet, image, onTake }: { sheet: SheetState; image: { url: string } | null; onTake: () => void }) {
  const [phase, setPhase] = useState<Phase>('prep');
  const L = getLayout(sheet.layout); const url = image?.url ?? null;
  const calm = reducedMotion(); // “Reduce Motion” on: same print sequence, gentle reveal instead of slide + shake
  useEffect(() => {
    if (phase === 'prep') { sfx.prepare(); const t = setTimeout(() => setPhase('start'), 1500); return () => clearTimeout(t); }
    if (phase === 'start' && url) { sfx.printing(1 + EJECT_MS / 1000 * 0.7); const t = setTimeout(() => { setPhase('eject'); sfx.eject(EJECT_MS / 1000 * 0.9); }, 1000); return () => clearTimeout(t); }
    if (phase === 'eject') { const t = setTimeout(() => { setPhase('done'); sfx.done(); }, EJECT_MS + 150); return () => clearTimeout(t); }
  }, [phase, url]);
  const msg = { prep: 'Preparing... ♡', start: 'PRINTING ♡', eject: 'PRINTING ♡', done: 'READY! ♡' }[phase];
  return (
    <Machine className="printscreen">
      {phase === 'done' && <Twinkles n={12} />}
      <h1 className="ptitle small"><Puff text={msg} v={phase === 'done' ? 'pink' : 'white'} /></h1>
      <div className={`printer ${phase} ${phase === 'eject' && !calm ? 'shake' : ''}`}>
        <div className="pm-body">
          <div className="pm-top"><span className={`led ${phase === 'prep' ? 'amber' : phase === 'done' ? 'green' : 'pink'}`} /><span className="pm-name">MY PURIKURA</span><span className="pm-vent" /></div>
          <div className="pm-slot"><i /></div>
        </div>
        <div className="p-track" style={{ aspectRatio: `${L.W} / ${L.H}` }}>
          {url && (phase === 'eject' || phase === 'done') && (
            <div className={`p-paper ${phase === 'done' ? 'out' : ''}`} style={{ animationDuration: `${EJECT_MS}ms` }}>
              <img src={url} alt="Your purikura sheet" />
              <i className="p-gloss" style={{ animationDuration: `${EJECT_MS}ms` }} />
            </div>
          )}
          <i className="p-slotshadow" />
        </div>
      </div>
      <p className="print-sub">{phase === 'prep' ? 'Preparing your purikura... ♡' : phase === 'done' ? 'Your purikura is ready! ♡' : 'Printing your memories ♡ プリント中…'}</p>
      {phase === 'done' && <button className="btn take" data-nosfx onClick={() => { sfx.pop(4); onTake(); }}><Puff text="Take it! ♡" v="onpink" /><small>受け取る</small></button>}
    </Machine>
  );
}

/* ---------------- RECEIVE + SAVE (ref #10, #12) ---------------- */
export function Receive({ image, onBack, onAgain }: { image: { blob: Blob; url: string } | null; onBack: () => void; onAgain: () => void }) {
  const [toast, setToast] = useState<string | null>(null);
  const say = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(null), 2800); }, []);
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
  const fileOf = () => new File([image!.blob], `mypurikura_${new Date().toISOString().slice(0, 10)}.png`, { type: 'image/png' });
  const download = () => { if (!image) return; const a = document.createElement('a'); a.href = image.url; a.download = fileOf().name; document.body.appendChild(a); a.click(); a.remove(); sfx.save(); say(touch ? 'If nothing happened, long-press the sheet → “Add to Photos” ♡' : 'Saved to your Downloads ♡'); };
  const save = async () => {
    if (!image) return; const f = fileOf();
    if (touch && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); sfx.save(); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    download();
  };
    return (
    <Machine className="receive">
      <Twinkles n={14} />
      <div className="held">
        {image ? <img src={image.url} alt="Your purikura sheet — long-press to save" /> : <div className="land-loading">♡</div>}
        <span className="so-cute">So cute!</span>
      </div>
      <h1 className="ptitle"><span className="line"><Puff text="Your Purikura" v="pink" /></span><span className="line"><Puff text="is ready! ♡" v="glitter" /></span></h1>
      <button className="btn mega" onClick={save} disabled={!image}><Puff text="Save to my phone ♡" v="onpink" /><small>{touch ? 'Then tap “Save Image” to add it to Photos' : 'Full-size PNG'}</small></button>
      <button className="btn white" onClick={download} disabled={!image}><Puff text="Download ⤓" v="pink" /></button>
      <div className="row2">
        <button className="btn ghost" onClick={onBack}>More deco</button>
        <button className="btn ghost" onClick={onAgain}>Shoot again</button>
      </div>
      <p className="land-fine dark">iPhone: if the share sheet doesn’t open, long-press the sheet → “Add to Photos”.</p>
      <Toast msg={toast} />
    </Machine>
  );
}
