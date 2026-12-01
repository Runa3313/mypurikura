import { useEffect, useState } from 'react';
import './App.css';
import { Landing, ThemeSelect, Camera, Review, Print, Receive, useSheetExport } from './screens';
import { Studio, regenerate } from './Studio';
import { loadFonts } from './engine/fonts';
import { loadManifest } from './engine/assets';
import type { PresetId, SheetState, ThemeId } from './engine/types';
import { installAudio, setScene, type Scene } from './audio';
import { VoiceCaption } from './SoundPanel';

const MUSIC: Record<Screen, Scene> = { landing: 'lobby', theme: 'lobby', camera: 'camera', review: 'camera', studio: 'deco', print: 'print', receive: 'finale' };

type Screen = 'landing' | 'theme' | 'camera' | 'review' | 'studio' | 'print' | 'receive';

export default function App() {
  const [screen, setScreen] = useState<Screen>(() => (new URLSearchParams(location.search).get('screen') as Screen) || 'landing');
  const [fontsReady, setFontsReady] = useState(false);
  const [theme, setTheme] = useState<ThemeId>('heisei');
  const [shots, setShots] = useState<(HTMLCanvasElement | null)[]>([null, null, null, null]);
  const [retake, setRetake] = useState<number | null>(null);
  const [preset, setPreset] = useState<PresetId>('kawaii');
  const [sheet, setSheet] = useState<SheetState | null>(null);
  // the export is made once per finished sheet and shared by the printer and the save screen
  const [printed, setPrinted] = useState<SheetState | null>(null);
  const image = useSheetExport(printed);

  useEffect(() => { Promise.all([loadFonts(), loadManifest().catch(() => null)]).then(() => setFontsReady(true)); }, []);
  useEffect(() => { installAudio(); }, []);
  useEffect(() => { window.scrollTo(0, 0); setScene(MUSIC[screen]); }, [screen]);
  // test deep-links (?screen=studio) fill placeholder shots
  useEffect(() => {
    if (['landing', 'theme', 'camera'].includes(screen) || shots.every(Boolean)) return;
    import('./engine/placeholder').then((m) => setShots(m.placeholderSet()));
  }, [screen, shots]);

  const full = shots.every(Boolean) ? (shots as HTMLCanvasElement[]) : null;
  const toStudio = () => {
    if (!full) return;
    if (sheet && sheet.theme === theme) setSheet({ ...sheet, photos: full, preset });
    else setSheet(regenerate({ theme, layout: 'collage', preset, seed: (Math.random() * 1e9) | 0, names: '', frame: 'theme', photos: full, items: [] }, {}));
    setScreen('studio');
  };
  useEffect(() => { if (screen === 'studio' && full && fontsReady && (!sheet || sheet.photos !== full && !sheet.photos.every((p, i) => p === full[i]))) toStudio(); });
  useEffect(() => { if ((screen === 'print' || screen === 'receive') && !printed && sheet) setPrinted(sheet); }, [screen, printed, sheet]);
  // deep links straight to print/receive (testing) need a sheet too
  useEffect(() => { if ((screen === 'print' || screen === 'receive') && !sheet && full && fontsReady) setSheet(regenerate({ theme, layout: 'collage', preset, seed: 7, names: '', frame: 'theme', photos: full, items: [] }, {})); });

  return <>{view()}<VoiceCaption />
    <div className="rotate-hint" role="alert"><b><svg viewBox="0 0 40 60" width="40" height="60" fill="none" stroke="currentColor" strokeWidth="4"><rect x="4" y="4" width="32" height="52" rx="7" fill="#fff" /><circle cx="20" cy="48" r="2.5" fill="currentColor" stroke="none" /></svg></b><strong>縦向きにしてね ♡</strong><span>Please turn your phone upright</span></div></>;
  function view() {
  switch (screen) {
    case 'landing': return <Landing fontsReady={fontsReady} theme={theme} setTheme={setTheme} onStart={() => setScreen('theme')} />;
    case 'theme': return <ThemeSelect theme={theme} setTheme={setTheme} onApply={() => { setRetake(null); setScreen('camera'); }} onBack={() => setScreen('landing')} />;
    case 'camera': return <Camera shots={shots} setShots={setShots} retake={retake} preset={preset} setPreset={setPreset}
      onDone={() => { const wasRetake = retake != null; setRetake(null); setScreen(wasRetake ? 'review' : 'studio'); }} onCancel={() => { if (retake != null && full) { setRetake(null); setScreen('review'); } else setScreen('theme'); }} />;
    case 'review': return full ? <Review shots={full} setShots={(s) => setShots(s)} preset={preset} setPreset={setPreset}
      onRetake={(i) => { setRetake(i); setScreen('camera'); }} onNext={toStudio} /> : null;
    case 'studio': return sheet ? <Studio sheet={sheet} setSheet={(s) => { setSheet(s); if (s.theme !== theme) setTheme(s.theme); }} onDone={() => { setPrinted(sheet); setScreen('print'); }} onBack={() => setScreen('review')} /> : <div className="machine" />;
    case 'print': return sheet ? <Print sheet={sheet} image={image} onTake={() => setScreen('receive')} /> : null;
    case 'receive': return <Receive image={image} onBack={() => { setPrinted(null); setScreen('studio'); }} onAgain={() => { setShots([null, null, null, null]); setSheet(null); setPrinted(null); setScreen('camera'); }} />;
  }
  }
}
