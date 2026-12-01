/* ============================================================================
 * My PURIKURA — sound engine
 *
 *  master ─ compressor ─ speakers
 *    ├─ bgm   (scene music, crossfaded; ducked while the voice talks)
 *    ├─ voice (recorded voice files if provided, otherwise speechSynthesis)
 *    └─ sfx   (machine sounds, all synthesized here)
 *
 * Every BGM track and sound effect is an ORIGINAL composition, synthesized
 * live with the Web Audio API — no third-party recordings, so no licence risk.
 * Licensed tracks or recorded voice can be dropped in later through
 * public/assets/sounds/manifest.json (see SOUND_CREDITS.md).
 *
 * Nothing makes a sound before the first tap/click (browser autoplay rules).
 * ========================================================================== */

export type Scene = 'lobby' | 'camera' | 'deco' | 'print' | 'finale' | 'none';
export interface AudioSettings { muted: boolean; bgmOn: boolean; voiceOn: boolean; sfxOn: boolean; bgmVol: number; voiceVol: number; sfxVol: number }
const KEY = 'mp-audio-v2';
const DEFAULTS: AudioSettings = { muted: false, bgmOn: true, voiceOn: true, sfxOn: true, bgmVol: 0.6, voiceVol: 0.9, sfxVol: 0.8 };

let S: AudioSettings = (() => {
  try {
    const raw = localStorage.getItem(KEY); if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
    if (localStorage.getItem('mp-sound') === 'off') return { ...DEFAULTS, muted: true };
  } catch { /* private mode */ }
  return { ...DEFAULTS };
})();
const subs = new Set<() => void>();
export const getSettings = () => S;
export function subscribe(fn: () => void) { subs.add(fn); return () => { subs.delete(fn); }; }
export function updateSettings(p: Partial<AudioSettings>) {
  S = { ...S, ...p };
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ignore */ }
  applyLevels();
  if (S.muted || !S.voiceOn) stopVoice();
  if (!S.muted && S.bgmOn) { unlockAudio(); void startScene(scene); } else if (players.length) fadeOutAll(0.5);
  subs.forEach((f) => f());
}
// legacy API used by older call sites
export const soundOn = () => !S.muted;
export const setSound = (on: boolean) => updateSettings({ muted: !on });

/* ---------------------------------------------------------------- graph -- */
let ac: AudioContext | null = null;
let master: GainNode, bgmBus: GainNode, duckNode: GainNode, voiceBus: GainNode, sfxBus: GainNode, verbSend: GainNode, delaySend: GainNode, delay: DelayNode;
let noiseBuf: AudioBuffer;
let unlocked = false;

function build(a: AudioContext) {
  const comp = a.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.2;
  master = a.createGain(); master.connect(comp); comp.connect(a.destination);
  bgmBus = a.createGain(); duckNode = a.createGain(); duckNode.connect(bgmBus); bgmBus.connect(master);
  voiceBus = a.createGain(); voiceBus.connect(master);
  sfxBus = a.createGain(); sfxBus.connect(master);
  // shared reverb (generated impulse) + tempo delay for the music
  const verb = a.createConvolver(); const len = Math.floor(a.sampleRate * 1.7), ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  verb.buffer = ir; verbSend = a.createGain(); verbSend.gain.value = 1; const verbOut = a.createGain(); verbOut.gain.value = 0.32;
  verbSend.connect(verb); verb.connect(verbOut); verbOut.connect(master);
  delay = a.createDelay(1.5); delay.delayTime.value = 0.36; const fb = a.createGain(); fb.gain.value = 0.28; const dlp = a.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2600;
  delaySend = a.createGain(); delaySend.connect(delay); delay.connect(dlp); dlp.connect(fb); fb.connect(delay); const dOut = a.createGain(); dOut.gain.value = 0.5; dlp.connect(dOut); dOut.connect(duckNode);
  noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  applyLevels(true);
}
function applyLevels(now = false) {
  if (!ac) return; const t = ac.currentTime, tc = now ? 0.001 : 0.08;
  master.gain.setTargetAtTime(S.muted ? 0 : 1, t, tc);
  bgmBus.gain.setTargetAtTime(S.bgmOn ? S.bgmVol * 0.5 : 0, t, tc);
  voiceBus.gain.setTargetAtTime(S.voiceOn ? S.voiceVol : 0, t, tc);
  sfxBus.gain.setTargetAtTime(S.sfxOn ? S.sfxVol * 0.9 : 0, t, tc);
}

/** Call from any user gesture. Safe to call repeatedly. */
export function unlockAudio() {
  try {
    if (!ac) { ac = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); build(ac); }
    if (ac.state !== 'running') void ac.resume().then(() => { if (unlocked) void startScene(scene); });
    // iOS: also wake speechSynthesis inside the gesture
    if (!unlocked && 'speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }
  } catch { ac = null; return; }
  if (!unlocked) { unlocked = true; void loadSoundManifest(); void startScene(scene); }
}
let forced: BaseAudioContext | null = null; // offline rendering (promo / tests)
const live = (): AudioContext | null => (forced as AudioContext | null) ?? (ac && unlocked && !S.muted && ac.state === 'running' ? ac : null);

let installed = false;
/** Installs the gesture unlock, the global button “pi”, and background-tab pausing. */
export function installAudio() {
  if (installed || typeof document === 'undefined') return; installed = true;
  const un = () => unlockAudio();
  document.addEventListener('pointerdown', un, true); document.addEventListener('keydown', un, true);
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement | null)?.closest?.('button'); if (!b || b.disabled || b.closest('[data-nosfx]')) return;
    sfx.tap();
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) { void ac.suspend(); stopVoice(); } else if (unlocked) void ac.resume();
  });
}

/* ----------------------------------------------------------- primitives -- */
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
function env(g: AudioParam, t: number, a: number, peak: number, d: number, hold = 0) {
  g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
  if (hold) g.setValueAtTime(Math.max(peak, 0.0002), t + a + hold);
  g.exponentialRampToValueAtTime(0.0001, t + a + hold + d);
}
function osc(a: AudioContext, type: OscillatorType, f: number, t: number, end: number, dest: AudioNode, detune = 0) {
  const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune; o.connect(dest); o.start(t); o.stop(end + 0.05); return o;
}
function gain(a: AudioContext, dest: AudioNode | AudioParam, v = 1) { const g = a.createGain(); g.gain.value = v; if (dest instanceof AudioParam) g.connect(dest); else g.connect(dest); return g; }
function filt(a: AudioContext, type: BiquadFilterType, f: number, q: number, dest: AudioNode) { const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dest); return b; }
function noise(a: AudioContext, t: number, d: number, dest: AudioNode, rate = 1) {
  const s = a.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; s.connect(dest);
  s.start(t, Math.random() * 1.5); s.stop(t + d + 0.05); return s;
}
function sends(a: AudioContext, node: AudioNode, verb: number, dly = 0) {
  if (verb) node.connect(gain(a, verbSend, verb)); if (dly) node.connect(gain(a, delaySend, dly));
}

/* ------------------------------------------------- instruments (music) -- */
type Inst = (a: AudioContext, t: number, m: number, dur: number, v: number, out: AudioNode) => void;
const I: Record<string, Inst> = {
  // glassy music-box / toy bell
  bell: (a, t, m, dur, v, out) => {
    const g = gain(a, out, 1); env(g.gain, t, 0.004, v, Math.max(0.5, dur * 1.6));
    const f = hz(m); osc(a, 'sine', f, t, t + dur * 2 + 0.6, g);
    const g2 = gain(a, g, 0.28); osc(a, 'sine', f * 2, t, t + 0.5, g2); const g3 = gain(a, g, 0.12); osc(a, 'sine', f * 4.02, t, t + 0.25, g3);
    sends(a, g, 0.55, 0.35);
  },
  // bright Y2K supersaw lead
  lead: (a, t, m, dur, v, out) => {
    const lp = filt(a, 'lowpass', 4200, 1.2, out); const g = gain(a, lp, 1); const end = t + dur + 0.12;
    env(g.gain, t, 0.012, v, 0.14, Math.max(0.01, dur - 0.05));
    lp.frequency.setValueAtTime(5200, t); lp.frequency.exponentialRampToValueAtTime(2400, t + dur + 0.1);
    const f = hz(m); osc(a, 'sawtooth', f, t, end, g, -9); osc(a, 'sawtooth', f, t, end, g, 9); const sq = gain(a, g, 0.35); osc(a, 'square', f * 2, t, end, sq);
    sends(a, lp, 0.35, 0.4);
  },
  // soft square chip lead (camera stab)
  stab: (a, t, m, dur, v, out) => {
    const lp = filt(a, 'lowpass', 3400, 2, out); const g = gain(a, lp, 1); env(g.gain, t, 0.006, v, 0.09, Math.max(0.01, dur - 0.04));
    const f = hz(m); osc(a, 'square', f, t, t + dur + 0.1, g, -6); osc(a, 'sawtooth', f, t, t + dur + 0.1, g, 7);
    sends(a, lp, 0.25, 0.3);
  },
  pluck: (a, t, m, _dur, v, out) => {
    const lp = filt(a, 'lowpass', 3000, 3, out); lp.frequency.setValueAtTime(5200, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.25);
    const g = gain(a, lp, 1); env(g.gain, t, 0.003, v, 0.28); osc(a, 'triangle', hz(m), t, t + 0.4, g); osc(a, 'sawtooth', hz(m), t, t + 0.4, gain(a, g, 0.3), 5);
    sends(a, lp, 0.4, 0.3);
  },
  pad: (a, t, m, dur, v, out) => {
    const lp = filt(a, 'lowpass', 1500, 0.7, out); const g = gain(a, lp, 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.35); g.gain.setValueAtTime(v, t + dur - 0.05); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.45);
    const f = hz(m); osc(a, 'sawtooth', f, t, t + dur + 0.5, g, -11); osc(a, 'sawtooth', f, t, t + dur + 0.5, g, 11);
    sends(a, lp, 0.6);
  },
  bass: (a, t, m, dur, v, out) => {
    const lp = filt(a, 'lowpass', 900, 4, out); lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(420, t + 0.16);
    const g = gain(a, lp, 1); env(g.gain, t, 0.005, v, 0.08, Math.max(0.02, dur - 0.06));
    osc(a, 'sawtooth', hz(m), t, t + dur + 0.1, g); osc(a, 'sine', hz(m - 12), t, t + dur + 0.1, gain(a, g, 0.7));
  },
  softbass: (a, t, m, dur, v, out) => {
    const g = gain(a, out, 1); env(g.gain, t, 0.01, v, 0.2, Math.max(0.02, dur - 0.1)); osc(a, 'sine', hz(m), t, t + dur + 0.3, g); osc(a, 'triangle', hz(m), t, t + dur + 0.3, gain(a, g, 0.3));
  },
};
const D = {
  kick: (a: AudioContext, t: number, v: number, out: AudioNode) => {
    const g = gain(a, out, 1); env(g.gain, t, 0.002, v, 0.26); const o = osc(a, 'sine', 150, t, t + 0.3, g);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.13);
  },
  clap: (a: AudioContext, t: number, v: number, out: AudioNode) => {
    const g = gain(a, out, 1); const bp = filt(a, 'bandpass', 1500, 0.9, g);
    g.gain.setValueAtTime(0.0001, t); [0, 0.011, 0.022].forEach((o) => { g.gain.setValueAtTime(v, t + o); g.gain.exponentialRampToValueAtTime(v * 0.25, t + o + 0.009); });
    g.gain.setValueAtTime(v * 0.8, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); noise(a, t, 0.22, bp); sends(a, g, 0.35);
  },
  snap: (a: AudioContext, t: number, v: number, out: AudioNode) => {
    const g = gain(a, out, 1); env(g.gain, t, 0.001, v, 0.06); noise(a, t, 0.08, filt(a, 'highpass', 2400, 0.8, g));
    const g2 = gain(a, out, 1); env(g2.gain, t, 0.001, v * 0.5, 0.04); osc(a, 'sine', 1900, t, t + 0.06, g2); sends(a, g, 0.5);
  },
  hat: (a: AudioContext, t: number, v: number, out: AudioNode, open = false) => {
    const g = gain(a, out, 1); env(g.gain, t, 0.001, v, open ? 0.16 : 0.035); noise(a, t, open ? 0.2 : 0.06, filt(a, 'highpass', 7600, 0.7, g), 1.3);
  },
  shaker: (a: AudioContext, t: number, v: number, out: AudioNode) => {
    const g = gain(a, out, 1); env(g.gain, t, 0.012, v, 0.05); noise(a, t, 0.08, filt(a, 'bandpass', 6500, 1.5, g));
  },
};

/* ------------------------------------------------------------- songs -- */
// Notes: [step(16ths), midi, lengthInSteps]
type N = [number, number, number];
interface Song {
  id: Scene; title: string; bpm: number; bars: number;
  chords: number[][]; bass: number[];           // per bar
  bassPat: string; bassInst: keyof typeof I; bassV: number;
  drums: { k?: string; c?: string; s?: string; h?: string; o?: string; sh?: string }; drumV: number; fill?: boolean;
  lead?: N[][]; leadInst?: keyof typeof I; leadV?: number;
  arp?: { pat: string; inst: keyof typeof I; v: number; oct: number; bars?: 'all' | 'B' };
  padV: number; sparkle?: number;
}
const C = { C: [60, 64, 67, 72], G: [59, 62, 67, 71], Am: [57, 60, 64, 69], F: [57, 60, 65, 69], Em: [59, 64, 67, 71], Dm: [57, 62, 65, 69], Bb: [58, 62, 65, 70] };
const SONGS: Record<Exclude<Scene, 'none'>, Song> = {
  // Theme select / title — bright 2000s girls-pop, four-on-the-floor
  lobby: {
    id: 'lobby', title: 'Sugar Sparkle Lobby', bpm: 126, bars: 8,
    chords: [C.C, C.G, C.Am, C.F, C.C, C.G, C.Am, C.F], bass: [48, 43, 45, 41, 48, 43, 45, 41],
    bassPat: 'x.o.x.o.x.o.x.ox', bassInst: 'bass', bassV: 0.34,
    drums: { k: 'x...x...x...x...', c: '....x.......x...', h: '..x...x...x...x.', sh: 'x.xxx.xxx.xxx.xx' }, drumV: 0.8, fill: true,
    lead: [
      [[0, 76, 2], [2, 79, 2], [4, 81, 2], [6, 79, 2], [8, 76, 3], [12, 72, 2], [14, 74, 2]],
      [[0, 74, 2], [2, 76, 2], [4, 79, 4], [10, 74, 2], [12, 71, 4]],
      [[0, 72, 2], [2, 76, 2], [4, 81, 2], [6, 79, 2], [8, 76, 4], [12, 74, 2], [14, 72, 2]],
      [[0, 74, 6], [8, 72, 2], [10, 69, 2], [12, 72, 4]],
      [[0, 84, 2], [2, 83, 2], [4, 81, 2], [6, 79, 2], [8, 81, 2], [10, 79, 2], [12, 76, 4]],
      [[0, 79, 2], [2, 81, 2], [4, 83, 4], [8, 79, 4], [12, 74, 4]],
      [[0, 76, 2], [2, 79, 2], [4, 81, 4], [8, 84, 2], [10, 83, 2], [12, 81, 4]],
      [[0, 79, 4], [4, 77, 2], [6, 76, 2], [8, 74, 4], [12, 79, 2], [14, 83, 2]],
    ], leadInst: 'lead', leadV: 0.13,
    arp: { pat: 'x.xx.xx.x.xx.xx.', inst: 'bell', v: 0.05, oct: 24 }, padV: 0.045, sparkle: 4,
  },
  // Camera — energetic Y2K euro-pop, offbeat octave bass
  camera: {
    id: 'camera', title: 'Flash Pose Rush', bpm: 142, bars: 8,
    chords: [C.Am, C.F, C.C, C.G, C.Am, C.F, C.C, C.G], bass: [45, 41, 48, 43, 45, 41, 48, 43],
    bassPat: '..x...x...x...x.', bassInst: 'bass', bassV: 0.36,
    drums: { k: 'x...x...x...x...', c: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', o: '..x...x...x...x.' }, drumV: 0.78, fill: true,
    lead: [
      [[0, 81, 1], [2, 81, 1], [3, 84, 1], [4, 81, 1], [6, 79, 1], [7, 76, 2], [10, 76, 1], [11, 79, 1], [12, 81, 2], [14, 84, 2]],
      [[0, 84, 1], [2, 84, 1], [3, 86, 1], [4, 84, 1], [6, 81, 1], [7, 77, 2], [10, 77, 1], [11, 81, 1], [12, 84, 4]],
      [[0, 79, 1], [2, 79, 1], [3, 84, 1], [4, 79, 1], [6, 76, 1], [7, 72, 2], [10, 76, 1], [11, 79, 1], [12, 84, 2], [14, 88, 2]],
      [[0, 86, 3], [4, 83, 3], [8, 79, 2], [10, 83, 2], [12, 86, 4]],
      [], [], [], [],
    ], leadInst: 'stab', leadV: 0.1,
    arp: { pat: 'xxxxxxxxxxxxxxxx', inst: 'pluck', v: 0.06, oct: 12 }, padV: 0.04, sparkle: 2,
  },
  // Decoration — cute music box, gentle snaps
  deco: {
    id: 'deco', title: 'Glitter Heart Music Box', bpm: 108, bars: 8,
    chords: [C.F, C.Dm, C.Bb, C.C, C.F, C.Dm, C.Bb, C.C], bass: [41, 38, 46, 48, 41, 38, 46, 48],
    bassPat: 'x.......x...x...', bassInst: 'softbass', bassV: 0.3,
    drums: { k: 'x.......x.......', s: '....x.......x...', sh: '..x...x...x...x.' }, drumV: 0.5,
    lead: [
      [[0, 81, 2], [2, 84, 2], [4, 81, 2], [6, 77, 2], [8, 79, 2], [10, 81, 2], [12, 77, 4]],
      [[0, 74, 2], [2, 77, 2], [4, 81, 4], [8, 79, 2], [10, 77, 2], [12, 74, 4]],
      [[0, 74, 2], [2, 77, 2], [4, 82, 2], [6, 81, 2], [8, 79, 4], [12, 77, 4]],
      [[0, 79, 2], [2, 81, 2], [4, 79, 2], [6, 77, 2], [8, 76, 4], [12, 72, 4]],
      [[0, 84, 2], [2, 86, 2], [4, 84, 2], [6, 81, 2], [8, 84, 4], [12, 89, 4]],
      [[0, 86, 4], [4, 84, 2], [6, 81, 2], [8, 77, 4], [12, 81, 4]],
      [[0, 82, 2], [2, 81, 2], [4, 79, 2], [6, 77, 2], [8, 79, 2], [10, 81, 2], [12, 82, 4]],
      [[0, 84, 6], [8, 79, 2], [10, 76, 2], [12, 72, 4]],
    ], leadInst: 'bell', leadV: 0.15,
    arp: { pat: 'x...x...x...x...', inst: 'pluck', v: 0.035, oct: 12 }, padV: 0.035, sparkle: 2,
  },
  // Printer — soft and airy so the printer sounds stay in front
  print: {
    id: 'print', title: 'Printing Pop', bpm: 120, bars: 4,
    chords: [C.C, C.Am, C.F, C.G], bass: [48, 45, 41, 43],
    bassPat: 'x.......x.......', bassInst: 'softbass', bassV: 0.22,
    drums: { k: 'x.......x.......', sh: '..x...x...x...x.' }, drumV: 0.4,
    arp: { pat: 'x.x.x.x.x.x.x.x.', inst: 'bell', v: 0.06, oct: 12 }, padV: 0.04, sparkle: 1,
  },
  // Your purikura is ready — sweet, slower closing loop (a fanfare plays first)
  finale: {
    id: 'finale', title: 'Forever Kawaii', bpm: 112, bars: 8,
    chords: [C.C, C.Em, C.F, C.G, C.C, C.Em, C.F, C.G], bass: [48, 40, 41, 43, 48, 40, 41, 43],
    bassPat: 'x.....x.x.......', bassInst: 'softbass', bassV: 0.3,
    drums: { k: 'x.......x.......', c: '....x.......x...', h: '..x...x...x...x.' }, drumV: 0.55,
    lead: [
      [[0, 76, 4], [4, 79, 2], [6, 84, 6], [12, 83, 2], [14, 79, 2]],
      [[0, 79, 4], [4, 76, 4], [8, 71, 4], [12, 74, 4]],
      [[0, 77, 2], [2, 81, 2], [4, 84, 4], [8, 81, 2], [10, 79, 2], [12, 77, 4]],
      [[0, 79, 6], [8, 74, 2], [10, 76, 2], [12, 79, 4]],
      [[0, 84, 2], [2, 83, 2], [4, 84, 4], [8, 88, 4], [12, 86, 4]],
      [[0, 83, 4], [4, 79, 4], [8, 76, 4], [12, 79, 4]],
      [[0, 81, 2], [2, 84, 2], [4, 89, 4], [8, 88, 2], [10, 86, 2], [12, 84, 4]],
      [[0, 86, 8], [8, 83, 4], [12, 79, 4]],
    ], leadInst: 'bell', leadV: 0.14,
    arp: { pat: 'x..x..x.x..x..x.', inst: 'pluck', v: 0.04, oct: 12 }, padV: 0.05, sparkle: 2,
  },
};
export const TRACKS = Object.values(SONGS).map((s) => ({ id: s.id, title: s.title, bpm: s.bpm }));

/* --------------------------------------------------- sequencer / player -- */
interface Player { id: Scene; out: GainNode; next: number; step: number; song?: Song; src?: AudioBufferSourceNode; dead: boolean }
let players: Player[] = [];
let scene: Scene = 'none';
let timer: number | null = null;
const PENTA = [0, 2, 4, 7, 9];

function playStep(a: AudioContext, s: Song, step: number, t: number, out: AudioNode) {
  const spb = 60 / s.bpm / 4, bar = Math.floor(step / 16) % s.bars, st = step % 16, ch = s.chords[bar];
  const lastBar = bar === s.bars - 1;
  const dv = s.drumV;
  const at = (p?: string) => !!p && p[st] === 'x';
  if (at(s.drums.k) && !(lastBar && s.fill && st >= 12)) D.kick(a, t, 0.85 * dv, out);
  if (at(s.drums.c)) D.clap(a, t, 0.32 * dv, out);
  if (at(s.drums.s)) D.snap(a, t, 0.3 * dv, out);
  if (at(s.drums.h)) D.hat(a, t, (st % 2 ? 0.07 : 0.1) * dv, out);
  if (at(s.drums.o)) D.hat(a, t, 0.09 * dv, out, true);
  if (at(s.drums.sh)) D.shaker(a, t, 0.06 * dv, out);
  if (lastBar && s.fill && st >= 12) D.clap(a, t, (0.14 + (st - 12) * 0.05) * dv, out);
  // bass
  const bp = s.bassPat[st]; if (bp === 'x' || bp === 'o') I[s.bassInst](a, t, s.bass[bar] + (bp === 'o' ? 12 : 0), spb * 1.6, s.bassV, out);
  // pad on the downbeat of each bar
  if (st === 0) ch.forEach((m) => I.pad(a, t, m, spb * 16 - 0.05, s.padV, out));
  // lead
  const lb = s.lead?.[bar]; if (lb) for (const [ns, m, len] of lb) if (ns === st) I[s.leadInst!](a, t, m, len * spb, s.leadV!, out);
  // arp: walk up and down the chord
  if (s.arp && s.arp.pat[st] === 'x' && !(s.arp.bars === 'B' && bar < s.bars / 2)) {
    const seq = [0, 1, 2, 3, 2, 1]; const m = ch[seq[st % seq.length]] + s.arp.oct; I[s.arp.inst](a, t, m, spb * 1.5, s.arp.v, out);
  }
  // sparkle glints
  if (s.sparkle && st === 14 && bar % Math.max(1, Math.round(8 / s.sparkle)) === 1) {
    for (let k = 0; k < 4; k++) I.bell(a, t + k * spb * 0.5, 84 + 12 + PENTA[(k * 2 + bar) % 5], spb, 0.025 + k * 0.006, out);
  }
}
function tick() {
  const a = ac; if (!a) return;
  if (a.state !== 'running') return;
  const horizon = a.currentTime + 0.15;
  for (const p of players) {
    if (p.dead || !p.song) continue;
    if (p.next < a.currentTime - 0.2) p.next = a.currentTime + 0.05; // tab was asleep: resync instead of bursting
    const spb = 60 / p.song.bpm / 4;
    while (p.next < horizon) { playStep(a, p.song, p.step, p.next, p.out); p.next += spb; p.step = (p.step + 1) % (p.song.bars * 16); }
  }
}
function ensureTimer() { if (timer == null) timer = window.setInterval(tick, 30); }
function fadeOutAll(sec: number) {
  const a = ac; if (!a) return;
  for (const p of players) {
    if (p.dead) continue; p.dead = true;
    p.out.gain.cancelScheduledValues(a.currentTime); p.out.gain.setValueAtTime(p.out.gain.value, a.currentTime); p.out.gain.linearRampToValueAtTime(0.0001, a.currentTime + sec);
    const src = p.src; const out = p.out; setTimeout(() => { try { src?.stop(); } catch { /* */ } out.disconnect(); }, sec * 1000 + 600);
  }
  players = players.filter((p) => !p.dead);
}
async function startScene(next: Scene) {
  const a = live();
  const current = players.find((p) => !p.dead);
  if (current?.id === next) return; // already playing this music — keep it seamless, no cut
  if (!a || !S.bgmOn) return;
  fadeOutAll(next === 'none' ? 0.8 : 1.4);
  if (next === 'none') return;
  const out = a.createGain(); out.connect(duckNode); out.gain.setValueAtTime(0.0001, a.currentTime); out.gain.exponentialRampToValueAtTime(1, a.currentTime + 1.2);
  const p: Player = { id: next, out, next: a.currentTime + 0.12, step: 0, dead: false };
  players.push(p);
  const file = manifest?.bgm?.[next];
  if (file?.file) {
    const buf = await loadBuffer(file.file);
    if (buf && !p.dead) { const src = a.createBufferSource(); src.buffer = buf; src.loop = true; if (file.loopStart != null) src.loopStart = file.loopStart; if (file.loopEnd != null) src.loopEnd = file.loopEnd; const g = gain(a, out, file.gain ?? 1); src.connect(g); src.start(); p.src = src; return; }
  }
  if (p.dead) return;
  const song = SONGS[next]; p.song = song; delay.delayTime.setTargetAtTime((60 / song.bpm) * 0.75, a.currentTime, 0.05);
  ensureTimer();
}
/** Change the background music. Same track = keeps playing without a cut. */
export function setScene(next: Scene) { scene = next; void startScene(next); }

/* ----------------------------------------------------------------- SFX -- */
let lastDrag = 0;
const pent = (i: number) => 84 + [0, 2, 4, 7, 9, 12, 14, 16][i % 8];
export const sfx = {
  /** ピッ — every button */
  tap() { const a = live(); if (!a) return; const t = a.currentTime; const g = gain(a, sfxBus, 1); env(g.gain, t, 0.003, 0.11, 0.06); const o = osc(a, 'square', 1975, t, t + 0.08, filt(a, 'lowpass', 5200, 0.7, g)); o.frequency.setValueAtTime(2349, t + 0.025); },
  /** 3・2・1 — rising toy chime, “1” is the highest */
  count(n: number) {
    const a = live(); if (!a) return; const t = a.currentTime; const m = n === 3 ? 81 : n === 2 ? 83 : 88;
    const g = gain(a, sfxBus, 1); env(g.gain, t, 0.004, 0.22, 0.32); osc(a, 'triangle', hz(m), t, t + 0.4, g); osc(a, 'sine', hz(m + 12), t, t + 0.25, gain(a, g, 0.35)); sends(a, g, 0.3);
  },
  /** カシャッ — two-blade mechanical shutter + flash charge */
  shutter() {
    const a = live(); if (!a) return; const t = a.currentTime;
    [[0, 0.5], [0.075, 0.42]].forEach(([o, v]) => { const g = gain(a, sfxBus, 1); env(g.gain, t + o, 0.001, v, 0.05); noise(a, t + o, 0.08, filt(a, 'bandpass', 3200, 1.1, g)); const g2 = gain(a, sfxBus, 1); env(g2.gain, t + o, 0.001, v * 0.5, 0.03); osc(a, 'square', 180, t + o, t + o + 0.05, filt(a, 'lowpass', 900, 1, g2)); });
    const w = gain(a, sfxBus, 1); env(w.gain, t + 0.1, 0.05, 0.035, 0.4); const o = osc(a, 'sine', 2600, t + 0.1, t + 0.6, w); o.frequency.exponentialRampToValueAtTime(5200, t + 0.55);
  },
  /** ポンッ — sticker placed */
  pop(pitch = 0) {
    const a = live(); if (!a) return; const t = a.currentTime; const g = gain(a, sfxBus, 1); env(g.gain, t, 0.002, 0.32, 0.12);
    const o = osc(a, 'sine', 380 * Math.pow(2, pitch / 12), t, t + 0.16, g); o.frequency.exponentialRampToValueAtTime(1150 * Math.pow(2, pitch / 12), t + 0.05);
    const n = gain(a, sfxBus, 1); env(n.gain, t, 0.001, 0.08, 0.025); noise(a, t, 0.04, filt(a, 'bandpass', 2200, 2, n)); sends(a, g, 0.12);
  },
  /** light glassy tick while a sticker is dragged (throttled) */
  drag() {
    const a = live(); if (!a) return; const now = performance.now(); if (now - lastDrag < 110) return; lastDrag = now;
    const t = a.currentTime; const g = gain(a, sfxBus, 1); env(g.gain, t, 0.002, 0.035, 0.09); osc(a, 'sine', hz(pent(Math.floor(Math.random() * 8)) + 12), t, t + 0.12, g); sends(a, g, 0.3);
  },
  /** キラーン — sparkle */
  sparkle() {
    const a = live(); if (!a) return; const t = a.currentTime;
    [0, 1, 2, 3, 4, 5].forEach((k) => { const g = gain(a, sfxBus, 1); env(g.gain, t + k * 0.035, 0.002, 0.09 - k * 0.008, 0.5); osc(a, 'sine', hz(pent(k + 2) + 12), t + k * 0.035, t + k * 0.035 + 0.6, g); sends(a, g, 0.6); });
    const s = gain(a, sfxBus, 1); env(s.gain, t, 0.08, 0.025, 0.5); noise(a, t, 0.6, filt(a, 'highpass', 9000, 0.7, s));
  },
  /** ポンッ♡ — text added: pop + two-note heart chime */
  text() { sfx.pop(3); const a = live(); if (!a) return; const t = a.currentTime + 0.08; [88, 91].forEach((m, i) => { const g = gain(a, sfxBus, 1); env(g.gain, t + i * 0.09, 0.003, 0.11, 0.35); osc(a, 'triangle', hz(m), t + i * 0.09, t + i * 0.09 + 0.4, g); sends(a, g, 0.4); }); },
  /** soft reverse blip (undo / delete) */
  undo() { const a = live(); if (!a) return; const t = a.currentTime; const g = gain(a, sfxBus, 1); env(g.gain, t, 0.004, 0.13, 0.12); const o = osc(a, 'triangle', 1400, t, t + 0.16, g); o.frequency.exponentialRampToValueAtTime(520, t + 0.12); },
  remove() { const a = live(); if (!a) return; const t = a.currentTime; const g = gain(a, sfxBus, 1); env(g.gain, t, 0.004, 0.16, 0.18); const o = osc(a, 'sine', 900, t, t + 0.22, g); o.frequency.exponentialRampToValueAtTime(180, t + 0.18); },
  /** ✦ Auto deco — magic sweep */
  magic() { const a = live(); if (!a) return; const t = a.currentTime; for (let k = 0; k < 10; k++) { const g = gain(a, sfxBus, 1); env(g.gain, t + k * 0.03, 0.002, 0.06, 0.3); osc(a, 'sine', hz(72 + [0, 4, 7, 12, 16, 19, 24, 28, 31, 36][k]), t + k * 0.03, t + k * 0.03 + 0.35, g); sends(a, g, 0.5); } },
  /** gorgeous finishing chime (PRINT button) */
  finish() {
    const a = live(); if (!a) return; const t = a.currentTime;
    [72, 76, 79, 84, 88, 91, 96].forEach((m, k) => { const g = gain(a, sfxBus, 1); env(g.gain, t + k * 0.055, 0.003, 0.13, 1.1); osc(a, 'sine', hz(m), t + k * 0.055, t + k * 0.055 + 1.3, g); osc(a, 'triangle', hz(m + 12), t + k * 0.055, t + k * 0.055 + 0.5, gain(a, g, 0.25)); sends(a, g, 0.7, 0.3); });
    [60, 64, 67, 72].forEach((m) => { const g = gain(a, sfxBus, 1); env(g.gain, t + 0.38, 0.03, 0.06, 1.4); osc(a, 'sawtooth', hz(m), t + 0.38, t + 2, filt(a, 'lowpass', 2400, 0.7, g), 8); sends(a, g, 0.6); });
    sfx.sparkle();
  },
  /** printer warming up — low hum + relay clicks */
  prepare() {
    const a = live(); if (!a) return; const t = a.currentTime;
    const g = gain(a, sfxBus, 1); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + 1.4);
    const o = osc(a, 'sawtooth', 60, t, t + 1.5, filt(a, 'lowpass', 300, 1, g)); o.frequency.linearRampToValueAtTime(95, t + 1.3);
    [0.25, 0.7, 1.15].forEach((o2) => { const c = gain(a, sfxBus, 1); env(c.gain, t + o2, 0.001, 0.2, 0.03); noise(a, t + o2, 0.04, filt(a, 'bandpass', 1800, 3, c)); });
  },
  /** ウィーン、ガガガ — motor whine + gear chatter for `secs` */
  printing(secs: number) {
    const a = live(); if (!a) return; const t = a.currentTime, end = t + secs;
    // whine
    const wg = gain(a, sfxBus, 1); wg.gain.setValueAtTime(0.0001, t); wg.gain.linearRampToValueAtTime(0.05, t + 0.35); wg.gain.setValueAtTime(0.05, end - 0.4); wg.gain.linearRampToValueAtTime(0.0001, end);
    const lp = filt(a, 'bandpass', 900, 2.5, wg); const w = osc(a, 'sawtooth', 110, t, end, lp); w.frequency.exponentialRampToValueAtTime(240, t + 0.5); w.frequency.setValueAtTime(240, end - 0.5); w.frequency.exponentialRampToValueAtTime(120, end);
    const vib = osc(a, 'sine', 7, t, end, gain(a, w.frequency, 6)); void vib;
    // gear chatter: noise chopped by a square LFO (ガガガ)
    const gg = gain(a, sfxBus, 0); const chop = a.createGain(); chop.gain.value = 0; chop.connect(gg);
    const lfo = osc(a, 'square', 19, t, end, gain(a, chop.gain, 0.5)); void lfo; const dc = a.createConstantSource(); dc.offset.value = 0.5; dc.connect(chop.gain); dc.start(t); dc.stop(end + 0.05);
    gg.gain.setValueAtTime(0.0001, t); gg.gain.linearRampToValueAtTime(0.09, t + 0.3); gg.gain.setValueAtTime(0.09, end - 0.3); gg.gain.linearRampToValueAtTime(0.0001, end);
    noise(a, t, secs, filt(a, 'bandpass', 420, 1.4, chop)); noise(a, t + 1, Math.max(0.1, secs - 1), filt(a, 'bandpass', 1800, 3, chop), 0.7);
  },
  /** スルスル — paper sliding out */
  eject(secs = 1.6) {
    const a = live(); if (!a) return; const t = a.currentTime;
    const g = gain(a, sfxBus, 1); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.25); g.gain.setValueAtTime(0.11, t + secs - 0.5); g.gain.linearRampToValueAtTime(0.0001, t + secs);
    const bp = filt(a, 'bandpass', 2600, 0.9, g); bp.frequency.setValueAtTime(1800, t); bp.frequency.linearRampToValueAtTime(3600, t + secs); noise(a, t, secs, bp, 0.9);
    for (let k = 0.2; k < secs - 0.2; k += 0.22 + Math.random() * 0.12) { const c = gain(a, sfxBus, 1); env(c.gain, t + k, 0.001, 0.035, 0.03); noise(a, t + k, 0.04, filt(a, 'highpass', 4000, 1, c)); }
  },
  /** print finished — the completion jingle */
  done() {
    const a = live(); if (!a) return; const t = a.currentTime; const spb = 60 / 132 / 2;
    const mel: [number, number, number][] = [[0, 72, 1], [1, 76, 1], [2, 79, 1], [3, 84, 2], [5, 83, 1], [6, 84, 3]];
    mel.forEach(([s, m, l]) => { const g = gain(a, sfxBus, 1); env(g.gain, t + s * spb, 0.006, 0.14, 0.12, l * spb); osc(a, 'square', hz(m), t + s * spb, t + (s + l) * spb + 0.2, filt(a, 'lowpass', 3800, 1, g)); osc(a, 'sine', hz(m + 12), t + s * spb, t + (s + l) * spb + 0.6, gain(a, g, 0.4)); sends(a, g, 0.5, 0.25); });
    [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79]].forEach((chd, i) => chd.forEach((m) => { const g = gain(a, sfxBus, 1); env(g.gain, t + i * spb * 2, 0.01, 0.035, 0.1, spb * 2); osc(a, 'sawtooth', hz(m), t + i * spb * 2, t + (i + 1) * spb * 2 + 0.2, filt(a, 'lowpass', 2000, 0.7, g), 7); }));
    setTimeout(() => sfx.sparkle(), spb * 6 * 1000);
  },
  /** saved to phone */
  save() { const a = live(); if (!a) return; const t = a.currentTime; [[84, 0], [91, 0.09], [96, 0.18]].forEach(([m, o]) => { const g = gain(a, sfxBus, 1); env(g.gain, t + o, 0.003, 0.14, 0.45); osc(a, 'triangle', hz(m), t + o, t + o + 0.5, g); sends(a, g, 0.5); }); },
  /** heart burst on START */
  start() { const a = live(); if (!a) return; sfx.pop(5); const t = a.currentTime; [79, 84, 88].forEach((m, i) => { const g = gain(a, sfxBus, 1); env(g.gain, t + 0.06 + i * 0.06, 0.003, 0.12, 0.4); osc(a, 'square', hz(m), t + 0.06 + i * 0.06, t + 0.5 + i * 0.06, filt(a, 'lowpass', 3500, 1, g)); sends(a, g, 0.4); }); },
};

/* --------------------------------------------------------------- voice -- */
export type VoiceKey = 'printing' | 'ready';
interface Line { show: string; say: string; pitch?: number; rate?: number }
// `say` is what the speech engine reads (kana reads more naturally and keeps the cute Japanese-English feel)
const LINES: Record<VoiceKey, Line[]> = {
  printing: [{ show: 'Printing〜♪', say: 'プリンティング〜！' }],
  ready: [{ show: 'Your PURIKURA is ready〜♡', say: 'ユア、プリクラ、イズ、レディ〜！', rate: 1.05 }],
};
let lastSaid = '';
let speaking = 0;
let ttsVoice: SpeechSynthesisVoice | null = null;
const voiceListeners = new Set<(s: string | null) => void>();
export const onCaption = (fn: (s: string | null) => void) => { voiceListeners.add(fn); return () => { voiceListeners.delete(fn); }; };
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices(); if (!vs.length) return;
  const score = (v: SpeechSynthesisVoice) => (/^ja/i.test(v.lang) ? 20 : 0) + (/kyoko|o-ren|nanami|haruka|ayumi|sayaka|mizuki|google 日本語|female|女性/i.test(v.name) ? 6 : 0) - (/otoya|ichiro|keita|hattori|male|男性/i.test(v.name) && !/female/i.test(v.name) ? 10 : 0) + (v.localService ? 1 : 0) + (/enhanced|premium|natural|neural/i.test(v.name) ? 3 : 0);
  ttsVoice = [...vs].sort((a, b) => score(b) - score(a))[0] ?? null;
  if (ttsVoice && !/^ja/i.test(ttsVoice.lang)) ttsVoice = null; // no Japanese voice: stay quiet rather than mispronounce
}
if (typeof window !== 'undefined' && 'speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }
let duckCount = 0;
function duck(on: boolean) {
  if (!ac) return; duckCount = Math.max(0, duckCount + (on ? 1 : -1));
  const t = ac.currentTime; duckNode.gain.cancelScheduledValues(t); duckNode.gain.setTargetAtTime(duckCount ? 0.32 : 1, t, duckCount ? 0.05 : 0.25);
}
function caption(s: string | null) { voiceListeners.forEach((f) => f(s)); }
export function stopVoice() {
  try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch { /* */ }
  if (speaking) { speaking = 0; duckCount = 0; duck(false); caption(null); }
}
/**
 * Speak a line. `chance` lets frequent moments stay fresh; the same line is
 * never said twice in a row. `interrupt` cuts a line that is still talking
 * (used for the countdown), otherwise a busy voice simply skips.
 */
export function voice(key: VoiceKey, opts: { chance?: number; index?: number; interrupt?: boolean } = {}) {
  if (!live() || !S.voiceOn) return false;
  if (opts.chance != null && Math.random() > opts.chance) return false;
  if (speaking && !opts.interrupt) return false;
  const pool = LINES[key]; let line: Line;
  if (opts.index != null) line = pool[opts.index];
  else { const c = pool.filter((l) => l.say !== lastSaid); line = (c.length ? c : pool)[Math.floor(Math.random() * (c.length || pool.length))]; }
  if (opts.interrupt) stopVoice();
  lastSaid = line.say;
  // recorded voice file override
  const rec = manifest?.voice?.[key]?.find((v) => v.text === line.show) ?? manifest?.voice?.[key]?.[0];
  if (rec?.file) { void playVoiceFile(rec.file, line.show); return true; }
  if (!('speechSynthesis' in window) || !ttsVoice) return false;
  const u = new SpeechSynthesisUtterance(line.say);
  u.voice = ttsVoice; u.lang = ttsVoice.lang; u.pitch = Math.min(2, (line.pitch ?? 1.5) + (Math.random() - 0.5) * 0.08); u.rate = (line.rate ?? 1.12) + (Math.random() - 0.5) * 0.04;
  u.volume = Math.min(1, S.voiceVol * 1.05);
  speaking++; duck(true); caption(line.show);
  const end = () => { if (speaking) { speaking--; duck(false); } setTimeout(() => { if (!speaking) caption(null); }, 350); };
  u.onend = end; u.onerror = end;
  speechSynthesis.speak(u);
  setTimeout(() => { if (speaking && !speechSynthesis.speaking) end(); }, 4000); // safety for engines that never fire onend
  return true;
}
async function playVoiceFile(file: string, show: string) {
  const a = live(); if (!a) return; const buf = await loadBuffer(file); if (!buf) return;
  const s = a.createBufferSource(); s.buffer = buf; s.connect(voiceBus); speaking++; duck(true); caption(show);
  s.onended = () => { speaking = Math.max(0, speaking - 1); duck(false); setTimeout(() => { if (!speaking) caption(null); }, 300); };
  s.start();
}

/* ------------------------------------------------ optional file manifest -- */
export interface Credit { title: string; artist: string; license: string; url?: string; use: string; file?: string }
interface SoundManifest {
  bgm?: Partial<Record<Scene, { file: string; loopStart?: number; loopEnd?: number; gain?: number } | null>>;
  voice?: Partial<Record<VoiceKey, { file: string; text: string }[]>>;
  credits?: Credit[];
}
let manifest: SoundManifest | null = null;
const bufCache = new Map<string, Promise<AudioBuffer | null>>();
function loadBuffer(file: string) {
  if (!bufCache.has(file)) bufCache.set(file, fetch(new URL(file, new URL('./assets/sounds/', location.href)).href).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ac!.decodeAudioData(b)).catch(() => null));
  return bufCache.get(file)!;
}
let manifestP: Promise<SoundManifest | null> | null = null;
export function loadSoundManifest() {
  manifestP ??= fetch('./assets/sounds/manifest.json').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((m) => { manifest = m; return m; });
  return manifestP;
}
export const ORIGINAL_CREDITS: Credit[] = [
  ...TRACKS.map((t) => ({ title: t.title, artist: 'My PURIKURA (original)', license: 'Original work — synthesized live in your browser', use: `BGM · ${t.id}` })),
  { title: 'Machine sounds (pi, shutter, pop, kira, printer…)', artist: 'My PURIKURA (original)', license: 'Original work — synthesized live in your browser', use: 'SFX' },
];
export const nowPlaying = (): string | null => {
  const p = players.find((x) => !x.dead); if (!p) return null;
  const f = manifest?.bgm?.[p.id]?.file; if (f) return manifest?.credits?.find((c) => c.file === f)?.title ?? f;
  return p.id === 'none' ? null : SONGS[p.id].title;
};
export const fileCredits = () => manifest?.credits ?? [];
/** Dev tool: render a song + timed SFX cues offline (deterministic), e.g. for a promo video soundtrack. */
async function renderOffline(seconds: number, song: Exclude<Scene, 'none'> | null, cues: [number, keyof typeof sfx, ...number[]][]) {
  const sr = 48000, off = new OfflineAudioContext(2, Math.ceil(sr * seconds), sr);
  const saved = { ac, master, bgmBus, duckNode, voiceBus, sfxBus, verbSend, delaySend, delay, noiseBuf, S };
  ac = off as unknown as AudioContext; S = { ...DEFAULTS }; build(off as unknown as AudioContext); forced = off;
  if (song) {
    const sg = SONGS[song]; const out = off.createGain(); out.connect(duckNode); delay.delayTime.value = (60 / sg.bpm) * 0.75;
    const spb = 60 / sg.bpm / 4; for (let st = 0, t = 0; t < seconds; st++, t += spb) playStep(off as unknown as AudioContext, sg, st % (sg.bars * 16), t, out);
  }
  const used = new Set<number>();
  for (const [t, name, ...args] of cues) {
    let q = Math.round((t * sr) / 128); while (used.has(q)) q++; used.add(q);
    void off.suspend((q * 128) / sr).then(() => { (sfx[name] as (...a: number[]) => void)(...args); void off.resume(); });
  }
  const buf = await off.startRendering();
  forced = null; ({ ac, master, bgmBus, duckNode, voiceBus, sfxBus, verbSend, delaySend, delay, noiseBuf, S } = saved);
  return buf;
}

// dev-only hook for automated checks
if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__mpAudio = { ctx: () => ac, master: () => master, players: () => players.map((p) => ({ id: p.id, dead: p.dead })), scene: () => scene, sfx, voice, renderOffline };
}
