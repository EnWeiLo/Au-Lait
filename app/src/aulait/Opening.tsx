import { useEffect, useRef, useState } from 'react';
import { useLook } from './look';
import { loadFaces } from './Magazine';
import { SERIF } from './setter';

/** The app's opening (the phone's Opening.kt): a drop of light draws the mark, it is poured full, and goes to its place. */
export const LEAVES = 1.28;
export const LANDS = 1.78;
export const END = 1.9;
export const RING = 'M73.20,44.99 A10.4,10.4 0 0 1 73.20,63.01 L45.45,79.03 A10.4,10.4 0 0 1 29.85,70.02 L29.85,37.98 A10.4,10.4 0 0 1 45.45,28.97 Z';
const BOWL = 'M71.60,47.76 A7.2,7.2 0 0 1 71.60,60.24 L43.85,76.26 A7.2,7.2 0 0 1 33.05,70.02 L33.05,37.98 A7.2,7.2 0 0 1 43.85,31.74 Z';
const GLOW = [[12, 0.022], [9.6, 0.032], [7.6, 0.045], [5.8, 0.07], [4.4, 0.11]] as const;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const out = (x: number) => 1 - (1 - x) ** 3;
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

function curve(...p: number[]): [number, number][] {
  const made: [number, number][] = [];
  for (let i = 0; i + 7 < p.length; i += 6)
    for (let k = 0; k <= 16; k++) {
      const u = k / 16;
      const v = 1 - u;
      const at = (j: number) => v ** 3 * p[i + j]! + 3 * v * v * u * p[i + 2 + j]! + 3 * v * u * u * p[i + 4 + j]! + u ** 3 * p[i + 6 + j]!;
      made.push([at(0), at(1)]);
    }
  return made;
}
const FOAM = curve(28, 50, 36, 44.5, 42, 45.5, 50, 51, 58, 56.5, 66, 57.5, 82, 50);
const COFFEE = curve(28, 55, 36, 49.5, 42, 50.5, 50, 56, 58, 61.5, 66, 62, 82, 54.5);

/** The surface [d] behind the first drop: it rises, swings, and lies still as the mark has it; [gone] of it drunk since. */
function pour(points: [number, number][], t: number, d: number, gone: number): Path2D | null {
  const q = t - 0.34 - d;
  if (q <= 0) return null;
  const low = (1 - out(seg(t, 0.34 + d, 0.86 + d))) * 36 + gone * 31;
  const a = 6.2 * Math.exp(-3.6 * q);
  const path = new Path2D();
  for (const [x, y0] of points) {
    const u = (x - 55) / 27;
    path.lineTo(x, y0 + low + a * (u * Math.sin(11 * q) + 0.45 * Math.sin(3.1 * u + 13.75 * q)));
  }
  path.lineTo(82, 92);
  path.lineTo(28, 92);
  path.closePath();
  return path;
}

export function drawOpening(c: CanvasRenderingContext2D, w: number, h: number, t: number, home: DOMRect | null, drunk = 0): void {
  c.clearRect(0, 0, w, h);
  c.fillStyle = `rgb(0 0 0 / ${1 - seg(t, 1.4, 1.88)})`;
  c.fillRect(0, 0, w, h);
  const f = inOut(seg(t, LEAVES, LANDS));
  const big = Math.min(Math.min(w, h) * 0.34, 260);
  const [fx, fy] = [w / 2, h * 0.457];
  const [tx, ty] = home ? [home.x + home.width / 2, home.y + home.height / 2] : [fx, fy];
  const s = (big + ((home?.height ?? big) - big) * f) / 55.4;
  const gone = home ? 1 : 1 - seg(t, LEAVES, 1.6);
  const rise = f * f * (3 - 2 * f) * 0.35 + f * 0.65;
  if (gone > 0) {
    c.save();
    c.globalAlpha = gone;
    c.translate(fx + (tx - fx) * f, fy + (ty - fy) * rise);
    c.scale(s, s);
    c.translate(-54.1, -54);
    c.save();
    c.clip(new Path2D(BOWL));
    const foam = pour(FOAM, t, 0, drunk);
    if (foam) { c.fillStyle = '#f1e6d2'; c.fill(foam); }
    const coffee = pour(COFFEE, t, 0.035, drunk);
    if (coffee) {
      const g = c.createLinearGradient(0, 50, 0, 84);
      g.addColorStop(0, '#ebcfa9');
      g.addColorStop(0.45, '#c99a6b');
      g.addColorStop(1, '#8f5b38');
      c.fillStyle = g;
      c.fill(coffee);
    }
    c.restore();
    const drawn = inOut(seg(t, 0.06, 0.56));
    const glow = (1 - f) * (0.35 + 0.65 * seg(t, 0.1, 0.7));
    if (drawn > 0) {
      const ring = new Path2D(RING);
      const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      probe.setAttribute('d', RING);
      const length = probe.getTotalLength?.() ?? 160;
      if (drawn < 1) c.setLineDash([length * drawn, length]);
      c.lineCap = c.lineJoin = 'round';
      for (const [width, a] of GLOW) {
        c.lineWidth = width;
        c.strokeStyle = `rgb(255 226 180 / ${a * glow})`;
        c.stroke(ring);
      }
      c.lineWidth = 2.9;
      c.strokeStyle = '#f4eadb';
      c.stroke(ring);
      c.setLineDash([]);
      if (drawn < 1 && probe.getPointAtLength) {
        const p = probe.getPointAtLength(length * drawn);
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, 11);
        g.addColorStop(0, 'rgb(255 250 240 / 0.95)');
        g.addColorStop(0.22, 'rgb(255 228 185 / 0.55)');
        g.addColorStop(1, 'rgb(255 210 150 / 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(p.x, p.y, 11, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }
  const told = out(seg(t, 0.62, 0.98)) * (1 - seg(t, 1.2, 1.38));
  if (told > 0) {
    c.globalAlpha = told;
    c.fillStyle = '#f4eadb';
    c.textAlign = 'center';
    c.font = `300 ${big * 0.17}px ${SERIF}`;
    c.letterSpacing = `${big * 0.03}px`;
    c.fillText('Au Lait', w / 2 + big * 0.015, fy + big * 0.86 + 8 * (1 - told));
    c.letterSpacing = '0px';
    c.globalAlpha = 1;
  }
}

/** Once, as the app starts; a click or a key goes on to the app. */
export function Opening() {
  const [running, setRunning] = useState(() => useLook.getState().opening);
  const canvas = useRef<HTMLCanvasElement>(null);
  const at = useRef(0);
  useEffect(() => {
    if (!running) return;
    const el = canvas.current!;
    const c = el.getContext('2d')!;
    const k = window.devicePixelRatio || 1;
    let frame = 0;
    let last = 0;
    let live = true;
    const mark = () => document.querySelector<HTMLElement>('[data-au-home]');
    const tick = (now: number) => {
      // A frame that came late is a pause, not a jump.
      if (last) at.current += Math.min((now - last) / 1000, 0.034);
      last = now;
      const [w, h] = [window.innerWidth, window.innerHeight];
      if (el.width !== Math.round(w * k) || el.height !== Math.round(h * k)) { el.width = Math.round(w * k); el.height = Math.round(h * k); }
      c.setTransform(k, 0, 0, k, 0, 0);
      const home = mark();
      const box = home?.getBoundingClientRect();
      if (home) home.style.opacity = '0';
      drawOpening(c, w, h, at.current, box?.width ? box : null);
      if (at.current < END) frame = requestAnimationFrame(tick);
      else setRunning(false);
    };
    // The first pages are heavy to lay out; nothing is drawn yet, so that is waited for where it can't be seen.
    void Promise.race([loadFaces(), new Promise((r) => setTimeout(r, 900))]).then(() => {
      if (live) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(tick); });
    });
    const skip = () => { at.current = Math.max(at.current, LEAVES); };
    window.addEventListener('pointerdown', skip);
    window.addEventListener('keydown', skip);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
      const home = mark();
      if (home) home.style.opacity = '';
    };
  }, [running]);
  if (!running) return null;
  // Black from the first paint, so the app is never seen before it is opened.
  return <canvas ref={canvas} className="fixed inset-0 z-[99999] size-full" style={{ background: at.current ? undefined : '#000' }} aria-hidden="true" onAnimationStart={() => undefined} />;
}
