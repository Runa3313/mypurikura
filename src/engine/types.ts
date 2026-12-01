export type ThemeId = 'heisei' | 'angel' | 'y2k' | 'black';
export type LayoutId = 'collage' | 'sheet' | 'strip';
export type PresetId = 'natural' | 'kawaii' | 'gyaru';
export type TextStyle = 'puffy' | 'white3d' | 'chrome' | 'rhinestone' | 'hand' | 'neon' | 'bubble' | 'glitter' | 'marker' | 'bold' | 'glossy' | 'y2k' | 'script';
export type FrameKind = 'pinkLace' | 'rhinestoneHeart' | 'roseRibbon' | 'silverGlitter' | 'gingham' | 'leopard' | 'angelWing' | 'holo' | 'blackPink' | 'pearl' | 'heartChain' | 'floral' | 'ribbon';

interface Base { id: string; x: number; y: number; rot: number; scale: number; auto?: boolean }
export interface StickerDeco extends Base { kind: 'sticker'; sticker: string; size: number }
export interface TextDeco extends Base { kind: 'text'; text: string; style: TextStyle; size: number; fill: string; line: string; glow?: string; ow?: number }
export interface DoodleDeco extends Base {
  kind: 'doodle'; strokes: [number, number][][]; color: string; width: number; glow?: string; w: number; h: number;
}
export type Deco = StickerDeco | TextDeco | DoodleDeco;

export type PanelShape = 'rect' | 'round' | 'heart';
export interface Panel { x: number; y: number; w: number; h: number; rot: number; shape: PanelShape }
export interface LayoutSpec { W: number; H: number; panels: Panel[]; logo: { x: number; y: number; w: number; h: number; rot: number } }

export interface SheetState {
  theme: ThemeId; layout: LayoutId; preset: PresetId; seed: number; names: string; frame: FrameKind | 'theme';
  photos: HTMLCanvasElement[]; items: Deco[];
}
