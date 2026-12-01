import { useEffect, useState, useSyncExternalStore } from 'react';
import { getSettings, subscribe, updateSettings, unlockAudio, nowPlaying, ORIGINAL_CREDITS, fileCredits, loadSoundManifest, onCaption, sfx, type AudioSettings } from './audio';

const useAudio = () => useSyncExternalStore(subscribe, getSettings);

function Row({ label, jp, on, vol, k, kv }: { label: string; jp: string; on: boolean; vol: number; k: keyof AudioSettings; kv: keyof AudioSettings }) {
  return (
    <div className={`sp-row ${on ? '' : 'off'}`}>
      <button className={`sp-sw ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={`${label} ${on ? 'on' : 'off'}`} onClick={() => updateSettings({ [k]: !on } as Partial<AudioSettings>)}><i /></button>
      <span className="sp-lbl">{label}<small>{jp}</small></span>
      <input type="range" min={0} max={1} step={0.05} value={vol} aria-label={`${label} volume`} disabled={!on}
        onChange={(e) => updateSettings({ [kv]: +e.target.value } as Partial<AudioSettings>)}
        onPointerUp={() => { if (kv === 'sfxVol') sfx.pop(); }} />
    </div>
  );
}

/** Speaker button + settings popover. Used in the top bar and on the landing screen. */
export function SoundButton({ className = '' }: { className?: string }) {
  const s = useAudio(); const [open, setOpen] = useState(false); const [credits, setCredits] = useState(false);
  const [, force] = useState(0);
  useEffect(() => { if (!open) return; void loadSoundManifest().then(() => force((n) => n + 1)); const t = setInterval(() => force((n) => n + 1), 1500); return () => clearInterval(t); }, [open]);
  const on = !s.muted;
  const track = nowPlaying();
  return (
    <div className={`sp-wrap ${className}`}>
      <button className={`sound ${on ? '' : 'muted'}`} aria-label="Sound settings" aria-expanded={open} onClick={() => { unlockAudio(); setOpen(!open); }}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />{on ? <><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></> : <path d="M17 9l5 6M22 9l-5 6" />}</svg>
        {on && s.bgmOn && <span className="sp-note" aria-hidden>♪</span>}
      </button>
      {open && <>
        <div className="sp-scrim" onClick={() => setOpen(false)} />
        <div className="sp-pop" role="dialog" aria-label="Sound settings">
          <div className="sp-head"><b>Sound ♪</b><button className="sp-x" aria-label="Close" onClick={() => setOpen(false)}>×</button></div>
          <button className={`sp-master ${on ? 'on' : ''}`} onClick={() => updateSettings({ muted: on })}>{on ? '♪ SOUND ON' : '✕ SOUND OFF'}<small>{on ? 'タップでミュート' : 'タップで音を出す'}</small></button>
          <div className={on ? '' : 'sp-dim'}>
            <Row label="BGM" jp="音楽" on={s.bgmOn} vol={s.bgmVol} k="bgmOn" kv="bgmVol" />
            <Row label="SFX" jp="効果音" on={s.sfxOn} vol={s.sfxVol} k="sfxOn" kv="sfxVol" />
          </div>
          <p className="sp-now">{on && s.bgmOn && track ? <>Now playing ♪ <b>{track}</b></> : 'Music is off'}</p>
          <button className="sp-cr-btn" aria-expanded={credits} onClick={() => setCredits(!credits)}>Credits & Licenses {credits ? '▴' : '▾'}</button>
          {credits && <ul className="sp-credits">
            {[...fileCredits(), ...ORIGINAL_CREDITS].map((c, i) => <li key={i}><b>{c.title}</b><span>{c.use} · {c.artist}</span><em>{c.license}</em>{c.url && <a href={c.url} target="_blank" rel="noreferrer">source ↗</a>}</li>)}
          </ul>}
          <p className="sp-fine">Settings are saved on this device.</p>
        </div>
      </>}
    </div>
  );
}

/** Little speech bubble that shows what the machine voice is saying. */
export function VoiceCaption() {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => onCaption(setT), []);
  return t ? <div className="vcap" role="status" aria-live="polite" key={t}>{t}</div> : null;
}
