import type { LyricLine } from '@/lyrics/model';

export interface Song { title: string; artist: string; cover: string; lines: LyricLine[]; length: number }
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const $ = <T extends Element>(q: string, of: ParentNode = document) => of.querySelector<T>(q)!;

// ---- One clock, asleep for whatever is out of sight ----
export type Tick = (now: number) => void;
const seen = new Map<Element, { tick: Tick; on: boolean }>();
const eye = new IntersectionObserver((all) => { for (const e of all) { const s = seen.get(e.target); if (s) s.on = e.isIntersecting; } });
export const whileSeen = (el: Element, tick: Tick) => { seen.set(el, { tick, on: false }); eye.observe(el); };
export const beat = (now: number) => { for (const s of seen.values()) if (s.on) s.tick(now); requestAnimationFrame(beat); };

/** Sizes a canvas for [w] by [h] of the page, drawn in units [k] of its pixels large. */
export function fit(el: HTMLCanvasElement, w: number, h: number, k = 1): CanvasRenderingContext2D {
  const d = Math.min(window.devicePixelRatio || 1, 2.5);
  const [W, H] = [Math.max(1, Math.round(w * d)), Math.max(1, Math.round(h * d))];
  if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
  const c = el.getContext('2d')!;
  c.setTransform(d * k, 0, 0, d * k, 0, 0);
  return c;
}
export const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** From 0 to 1 as [v] goes from [a] to [b], without a jolt at either end. */
export const ease = (v: number, a = 0, b = 1) => { const x = clamp((v - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
