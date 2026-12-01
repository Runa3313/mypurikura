import type { LayoutId, LayoutSpec } from './types';

export const LAYOUT_INFO: Record<LayoutId, { name: string; jp: string }> = {
  collage: { name: 'COLLAGE', jp: 'ぎっしり' },
  sheet: { name: 'SHEET 2×2', jp: 'シール' },
  strip: { name: 'STRIP', jp: '縦4コマ' },
};

export function getLayout(id: LayoutId): LayoutSpec {
  if (id === 'collage') return {
    W: 1600, H: 2200,
    panels: [
      { x: 60, y: 70, w: 920, h: 1150, rot: -2.5, shape: 'rect' },
      { x: 1020, y: 110, w: 520, h: 650, rot: 4, shape: 'round' },
      { x: 990, y: 790, w: 560, h: 640, rot: -3, shape: 'heart' },
      { x: 80, y: 1270, w: 880, h: 690, rot: 2, shape: 'rect' },
    ],
    logo: { x: 990, y: 1500, w: 580, h: 620, rot: -4 },
  };
  if (id === 'strip') {
    const W = 880, pad = 50, gap = 34, pw = 780, ph = 590;
    return {
      W, H: pad + ph * 4 + gap * 3 + 380,
      panels: [0, 1, 2, 3].map((i) => ({ x: pad + (i % 2 ? 10 : -6), y: pad + i * (ph + gap), w: pw, h: ph, rot: i % 2 ? 1.2 : -1, shape: 'rect' as const })),
      logo: { x: 40, y: pad + ph * 4 + gap * 3 + 10, w: 800, h: 340, rot: -2 },
    };
  }
  const W = 1600, pad = 64, gap = 44, pw = Math.round((W - pad * 2 - gap) / 2), ph = Math.round(pw * 1.25);
  return {
    W, H: pad + ph * 2 + gap + 330,
    panels: [0, 1, 2, 3].map((i) => ({ x: pad + (i % 2) * (pw + gap), y: pad + Math.floor(i / 2) * (ph + gap), w: pw, h: ph, rot: [-0.8, 0.6, 0.7, -0.5][i], shape: 'rect' as const })),
    logo: { x: 200, y: pad + ph * 2 + gap + 10, w: 1200, h: 300, rot: -1.5 },
  };
}
