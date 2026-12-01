// Illustrated placeholder "photos" for the prototype (no real people).
// Three friends with different skin tones and hair, four poses.
import { mk, ctx2d, type Ctx, heartPath } from './util';

interface Girl { skin: string; shade: string; hair: string; hairHi: string; top: string; style: 'long' | 'bob' | 'curls'; lip: string }
const GIRLS: Girl[] = [
  { skin: '#f6d3bf', shade: '#e8b49b', hair: '#e2b45e', hairHi: '#f7dc95', top: '#ff8cc6', style: 'long', lip: '#e8628f' },
  { skin: '#8a5634', shade: '#6e4127', hair: '#1d1214', hairHi: '#4a3238', top: '#1a1418', style: 'curls', lip: '#b23a5e' },
  { skin: '#d6a07a', shade: '#bf845e', hair: '#2a1814', hairHi: '#5c3a2c', top: '#ffffff', style: 'bob', lip: '#d4506f' },
];
type Pose = { pos: [number, number, number][]; mouth: ('smile' | 'kiss' | 'grin' | 'open')[]; peace: boolean[] };
const POSES: Pose[] = [
  { pos: [[250, 560, -8], [460, 520, 3], [665, 575, 9]], mouth: ['smile', 'grin', 'smile'], peace: [true, false, true] },
  { pos: [[300, 590, 10], [470, 500, -4], [640, 560, -10]], mouth: ['kiss', 'kiss', 'kiss'], peace: [false, true, false] },
  { pos: [[330, 560, 14], [460, 600, 0], [590, 560, -14]], mouth: ['grin', 'open', 'grin'], peace: [true, true, true] },
  { pos: [[230, 540, -4], [450, 560, 6], [680, 530, -6]], mouth: ['smile', 'kiss', 'open'], peace: [false, true, true] },
];

function ell(x: Ctx, cx: number, cy: number, rx: number, ry: number, fill: string, rot = 0) { x.fillStyle = fill; x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, 7); x.fill(); }

function girl(x: Ctx, g: Girl, cx: number, cy: number, tilt: number, mouth: Pose['mouth'][number], peace: boolean, s = 1) {
  x.save(); x.translate(cx, cy); x.scale(s, s);
  // shoulders / body
  x.fillStyle = g.top; x.beginPath(); x.moveTo(-190, 520); x.quadraticCurveTo(-170, 250, 0, 230); x.quadraticCurveTo(170, 250, 190, 520); x.closePath(); x.fill();
  x.fillStyle = g.skin; x.beginPath(); x.moveTo(-48, 170); x.lineTo(48, 170); x.lineTo(60, 250); x.quadraticCurveTo(0, 290, -60, 250); x.closePath(); x.fill();
  x.rotate((tilt * Math.PI) / 180);
  // back hair
  x.fillStyle = g.hair;
  if (g.style === 'long') { x.beginPath(); x.moveTo(-150, -40); x.quadraticCurveTo(-180, 260, -120, 380); x.lineTo(120, 380); x.quadraticCurveTo(180, 260, 150, -40); x.closePath(); x.fill(); }
  if (g.style === 'curls') { ell(x, 0, -30, 178, 172, g.hair); for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; ell(x, Math.cos(a) * 172, -30 + Math.sin(a) * 166, 34, 34, g.hair); } x.strokeStyle = g.hairHi; x.lineWidth = 5; for (let i = 0; i < 9; i++) { const a = -2.6 + i * 0.3; x.beginPath(); x.arc(Math.cos(a) * 150, -30 + Math.sin(a) * 145, 16, 0, 3); x.stroke(); } }
  if (g.style === 'bob') { x.beginPath(); x.moveTo(-160, -60); x.quadraticCurveTo(-175, 140, -140, 170); x.lineTo(140, 170); x.quadraticCurveTo(175, 140, 160, -60); x.closePath(); x.fill(); }
  // face
  const fg = x.createRadialGradient(-30, -40, 20, 0, 0, 170); fg.addColorStop(0, g.skin); fg.addColorStop(1, g.shade);
  x.fillStyle = fg; x.beginPath(); x.ellipse(0, 0, 122, 150, 0, 0, 7); x.fill();
  ell(x, -126, 10, 18, 30, g.shade); ell(x, 126, 10, 18, 30, g.shade);
  // eyes
  for (const d of [-1, 1]) {
    ell(x, d * 48, -8, 26, 22, '#ffffff');
    ell(x, d * 48, -6, 17, 19, '#2a1610');
    ell(x, d * 48 - 6, -14, 6.5, 6.5, '#ffffff');
    ell(x, d * 48 + 7, 2, 3, 3, '#ffffff');
    x.strokeStyle = '#1a0e0a'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.ellipse(d * 48, -6, 28, 24, 0, Math.PI * 1.08, Math.PI * 1.92); x.stroke();
    x.lineWidth = 5; x.beginPath(); x.moveTo(d * 74, -30); x.lineTo(d * 84, -40); x.stroke();
    x.strokeStyle = g.hair === '#e2b45e' ? '#9a6a2a' : '#1d1214'; x.lineWidth = 7; x.beginPath(); x.moveTo(d * 22, -58); x.quadraticCurveTo(d * 48, -72, d * 76, -60); x.stroke();
    ell(x, d * 68, 46, 26, 14, 'rgba(255,90,140,.32)');
  }
  // nose
  x.strokeStyle = g.shade; x.lineWidth = 4; x.beginPath(); x.moveTo(-6, 34); x.quadraticCurveTo(0, 42, 6, 34); x.stroke();
  // mouth
  x.fillStyle = g.lip; x.strokeStyle = g.lip; x.lineWidth = 7; x.lineCap = 'round';
  if (mouth === 'smile') { x.beginPath(); x.arc(0, 58, 30, 0.2, Math.PI - 0.2); x.stroke(); }
  if (mouth === 'grin') { x.beginPath(); x.moveTo(-34, 64); x.quadraticCurveTo(0, 110, 34, 64); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.fillRect(-24, 64, 48, 9); }
  if (mouth === 'kiss') { ell(x, 0, 74, 14, 17, g.lip); ell(x, -3, 70, 4, 4, 'rgba(255,255,255,.6)'); }
  if (mouth === 'open') { ell(x, 0, 74, 20, 24, '#7a1f3a'); ell(x, 0, 86, 12, 8, '#ff7a9a'); }
  // fringe
  x.fillStyle = g.hair;
  if (g.style === 'curls') for (let i = 0; i < 6; i++) ell(x, -88 + i * 35, -132 + Math.abs(i - 2.5) * 8, 30, 28, g.hair);
  else {
    x.beginPath(); x.moveTo(-135, -40); x.quadraticCurveTo(-140, -175, 0, -168); x.quadraticCurveTo(140, -175, 135, -40);
    x.quadraticCurveTo(70, -110, 10, -95); x.quadraticCurveTo(-60, -110, -135, -40); x.fill();
    x.strokeStyle = g.hairHi; x.lineWidth = 6; x.beginPath(); x.moveTo(-80, -140); x.quadraticCurveTo(-20, -160, 50, -145); x.stroke();
  }
  x.restore();
  if (peace) {
    x.save(); x.translate(cx + (cx < 450 ? -120 : 120) * s, cy + 170 * s); x.rotate(cx < 450 ? -0.35 : 0.35); x.scale(s, s);
    x.fillStyle = g.skin; x.strokeStyle = g.shade; x.lineWidth = 3;
    for (const [ox, a] of [[-14, -0.18], [14, 0.18]]) { x.save(); x.translate(ox, -40); x.rotate(a); x.beginPath(); x.roundRect(-11, -58, 22, 76, 11); x.fill(); x.stroke(); x.restore(); }
    x.beginPath(); x.ellipse(0, 0, 36, 32, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#ff8cc6'; for (const ox of [-14, 14]) { x.beginPath(); x.roundRect(ox - 9, -112, 18, 16, 6); x.fill(); }
    x.restore();
  }
}

export function makePlaceholder(i: number, w = 900, h = 1125): HTMLCanvasElement {
  const c = mk(w, h), x = ctx2d(c); x.save(); x.scale(w / 900, h / 1125);
  // booth backdrop: soft pink wall with light falloff
  const bg = x.createLinearGradient(0, 0, 0, 1125); bg.addColorStop(0, '#f8e4ee'); bg.addColorStop(1, '#e7c3d6'); x.fillStyle = bg; x.fillRect(0, 0, 900, 1125);
  x.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 6; k++) { heartPath(x, 120 + k * 140, 150 + (k % 2) * 60, 60); x.fill(); }
  const pose = POSES[i % POSES.length];
  const order = [0, 2, 1];
  for (const gi of order) { const [cx, cy, t] = pose.pos[gi]; girl(x, GIRLS[gi], cx, cy, t, pose.mouth[gi], pose.peace[gi], gi === 1 ? 0.95 : 0.9); }
  const v = x.createRadialGradient(450, 560, 300, 450, 560, 800); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(60,20,40,.25)'); x.fillStyle = v; x.fillRect(0, 0, 900, 1125);
  x.restore();
  return c;
}
export const placeholderSet = () => [0, 1, 2, 3].map((i) => makePlaceholder(i));
