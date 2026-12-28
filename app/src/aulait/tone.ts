import { useEffect, useRef, useState, type RefObject } from 'react';
import { artworkAtPixels } from '@/lib/artwork';
import type { Box } from './setter';

/** Three depths of one colour taken from a cover, and where on the cover it is quiet (the phone's SleevePage.kt). */
export interface Tone { base: string; glow: string; deep: string; /** [deep], for mixing. */ ink: [number, number, number]; map: CoverMap | null }

const N = 16;
const PX = 64;

/** A cover at sixteen squares a side: how much is going on in each. */
export class CoverMap {
  constructor(private readonly noise: Float32Array) {}
  static of(px: Uint8ClampedArray, w: number, h: number): CoverMap {
    const lin = (v: number) => (v / 255) ** 2.2;
    const lum = Float32Array.from({ length: w * h }, (_, i) => 0.2126 * lin(px[i * 4]!) + 0.7152 * lin(px[i * 4 + 1]!) + 0.0722 * lin(px[i * 4 + 2]!));
    const noise = new Float32Array(N * N);
    const n = new Float32Array(N * N);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = Math.floor((y * N) / h) * N + Math.floor((x * N) / w);
        const here = lum[y * w + x]!;
        noise[c]! += Math.abs(here - (x + 1 < w ? lum[y * w + x + 1]! : here)) + Math.abs(here - (y + 1 < h ? lum[(y + 1) * w + x]! : here));
        n[c]!++;
      }
    for (let i = 0; i < noise.length; i++) if (n[i]) noise[i]! /= n[i]!;
    return new CoverMap(noise);
  }
  busy(b: Box, w: number, h: number): number {
    const at = (v: number, of: number) => Math.min(N - 1, Math.max(0, Math.floor((v / of) * N)));
    let total = 0;
    let n = 0;
    for (let y = at(b.top, h); y <= at(b.bottom, h); y++) for (let x = at(b.left, w); x <= at(b.right, w); x++, n++) total += this.noise[y * N + x]!;
    return n ? total / n : 0;
  }
}

const BINS = 24;

export function toneOf(px: Uint8ClampedArray, w: number, h: number): Tone {
  const weight = new Float32Array(BINS);
  const sat = new Float32Array(BINS);
  const n = w * h;
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [px[i * 4]! / 255, px[i * 4 + 1]! / 255, px[i * 4 + 2]! / 255];
    const hi = Math.max(r, g, b);
    const lo = Math.min(r, g, b);
    const d = hi - lo;
    if (d < 1e-4) continue;
    const l = (hi + lo) / 2;
    const s = d / Math.max(1 - Math.abs(2 * l - 1), 1e-4);
    const hue = (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
    // Near black and near white have a hue only on paper.
    const colour = s * (1 - Math.abs(2 * l - 1));
    const bin = Math.min(BINS - 1, Math.floor((hue / 360) * BINS));
    weight[bin]! += colour;
    sat[bin]! += colour * s;
  }
  const smooth = [...weight].map((v, i) => v + 0.5 * (weight[(i + 1) % BINS]! + weight[(i + BINS - 1) % BINS]!));
  const best = smooth.indexOf(Math.max(...smooth));
  const rich = n ? weight.reduce((a, b) => a + b, 0) / n : 0;
  const plain = rich < 0.03;
  const told = plain ? 30 : ((best + 0.5) * 360) / BINS;
  // Orange and yellow go to olive in the dark; caramel is what they are remembered as.
  const hue = told >= 30 && told <= 72 ? 22 + (told - 30) * 0.25 : told;
  const s = plain ? 0.1 : Math.min(0.55, Math.max(0.22, (sat[best]! / Math.max(weight[best]!, 1e-4)) * 0.7));
  const hsl = (l: number, k = 1) => `hsl(${hue.toFixed(1)} ${(s * k * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`;
  const at = (l: number, k: number): [number, number, number] => {
    const sk = s * k;
    const f = (i: number) => { const x = (i + hue / 30) % 12; return 255 * (l - sk * Math.min(l, 1 - l) * Math.max(-1, Math.min(x - 3, 9 - x, 1))); };
    return [f(0), f(8), f(4)];
  };
  return { base: hsl(0.125), glow: hsl(0.215), deep: hsl(0.055, 0.9), ink: at(0.055, 0.9), map: n ? CoverMap.of(px, w, h) : null };
}

export const PLAIN = toneOf(new Uint8ClampedArray(0), 0, 0);
const known = new Map<string, Promise<Tone>>();

export function toneAt(url: string): Promise<Tone> {
  let job = known.get(url);
  if (!job) {
    job = (async () => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.referrerPolicy = 'no-referrer';
      image.src = artworkAtPixels(url, 226);
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = PX;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(image, 0, 0, PX, PX);
      return toneOf(context.getImageData(0, 0, PX, PX).data, PX, PX);
    })();
    known.set(url, job);
    job.catch(() => known.delete(url));
    if (known.size > 80) known.delete(known.keys().next().value!);
  }
  return job;
}

/** The last tone until the next is known, so a new song never flashes through grey. */
export function useTone(url: string | null): Tone {
  const [tone, setTone] = useState(PLAIN);
  useEffect(() => {
    if (!url) return setTone(PLAIN);
    let live = true;
    toneAt(url).then((t) => live && setTone(t), () => undefined);
    return () => { live = false; };
  }, [url]);
  return tone;
}

/** The cover small, in a form that may be read back: its edges are what the page goes on from. */
export function useSmallCover(url: string | null): RefObject<HTMLImageElement | null> {
  const held = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    held.current = null;
    if (!url) return;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.src = artworkAtPixels(url, 226);
    let live = true;
    image.decode().then(() => { if (live) held.current = image; }, () => undefined);
    return () => { live = false; };
  }, [url]);
  return held;
}
