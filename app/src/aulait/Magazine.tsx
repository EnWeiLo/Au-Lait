import { useEffect, useMemo, useRef, useState } from 'react';
import type { LyricLine } from '@/lyrics/model';
import { isGap } from '@/lyrics/model';
import { songClock, useMoment } from './clock';
import { ASCENT, chorusOf, forgetWidths, hash, LINE, SERIF, Setter, type Page } from './setter';

export const PAPER = '#f1e6d2';

/**
 * The serif, in as much of it as [text] is written with: it comes in parts by
 * script, and a canvas, unlike a page, has to be told to fetch them.
 */
export function loadFaces(text = ''): Promise<unknown> {
  const letters = [...new Set('夜a' + text)].join('');
  return Promise.all([300, 600].map((weight) => document.fonts.load(`${weight} 40px ${SERIF}`, letters))).then(forgetWidths, () => undefined);
}
/** True once [text] can be set; a slow line gets the system's letters meanwhile, and is set again. */
export function useFaces(text = ''): number {
  const [ready, setReady] = useState(0);
  useEffect(() => {
    let live = true;
    const show = () => live && setReady((n) => n + 1);
    const wait = setTimeout(show, 2500);
    void loadFaces(text).then(() => { clearTimeout(wait); show(); });
    return () => { live = false; clearTimeout(wait); };
  }, [text]);
  return ready;
}

/** cubic-bezier(0.16, 0.84, 0.24, 1), near enough, without solving for it each frame. */
const TABLE = (() => {
  const [x1, y1, x2, y2] = [0.16, 0.84, 0.24, 1];
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return Array.from({ length: 257 }, (_, i) => {
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (at(x1, x2, mid) < i / 256) lo = mid; else hi = mid; }
    return at(y1, y2, (lo + hi) / 2);
  });
})();
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const settle = (v: number) => TABLE[Math.round(clamp01(v) * 256)]!;
const LEAVE_MS = 420;

export interface Note { rows: string[]; px: number; x: number; y: number; right: boolean; middle?: boolean }

/** A translation set small at the foot of its line. */
export function setNote(text: string, page: Page, px: number, w: number, h: number, middle = false): Note {
  const c = document.createElement('canvas').getContext('2d')!;
  c.font = `300 ${px}px ${SERIF}`;
  const gutter = w * 0.065;
  const room = w - gutter * 2;
  const rows: string[] = [''];
  for (const part of text.match(/[\u3000-\u9fff\uac00-\ud7a3\uff00-\uffef]|[^\u3000-\u9fff\uac00-\ud7a3\uff00-\uffef]+?(?=\s|$|[\u3000-\u9fff])|\s+/g) ?? [text]) {
    if (c.measureText(rows.at(-1)! + part).width > room && rows.at(-1)) rows.push(part.trimStart());
    else rows[rows.length - 1] += part;
  }
  if (rows.length > 2) { rows.length = 2; rows[1] = rows[1]!.slice(0, -1) + '…'; }
  if (middle) return { rows, px, x: w / 2, y: Math.min(page.box.bottom - page.box.top > 0 ? page.box.bottom : 0, h - rows.length * px * 1.45), right: false, middle };
  const right = (page.box.left + page.box.right) / 2 > w * 0.58;
  const wide = Math.max(...rows.map((r) => c.measureText(r).width));
  const x = right ? Math.min(page.box.right, w - gutter) : Math.min(Math.max(page.box.left, gutter), Math.max(gutter, w - gutter - wide));
  return { rows, px, x: right ? Math.max(x, gutter + wide) : x, y: Math.min(page.box.bottom + px * 0.35, h - rows.length * px * 1.45), right };
}

/** Draws a page [at] so many milliseconds into its line; true once nothing more will move until it leaves. */
export function drawPage(c: CanvasRenderingContext2D, page: Page, note: Note | null, at: number, now: number, length: number, ink = PAPER): boolean {
  // A line gone by in a moment is set in a moment.
  const pace = Math.min(1, Math.max(0.35, length / 2600));
  const leave = 1 - clamp01((at - (length - LEAVE_MS * pace)) / (LEAVE_MS * pace));
  const arrive = settle(at / (900 * pace));
  let still = leave === 1 && at >= 900 * pace;
  c.fillStyle = ink;
  c.strokeStyle = ink;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  if (page.rule) {
    const [x0, y0, x1, y1] = page.rule;
    c.globalAlpha = 0.55 * leave;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x0 + (x1 - x0) * arrive, y0 + (y1 - y0) * arrive);
    c.stroke();
  }
  if (note) {
    // After the line itself has landed.
    const t = settle((at / pace - 520) / 800);
    if (t < 1) still = false;
    if (t > 0) {
      c.globalAlpha = t * leave * 0.66;
      c.font = `300 ${note.px}px ${SERIF}`;
      c.textAlign = note.middle ? 'center' : note.right ? 'right' : 'left';
      note.rows.forEach((r, i) => c.fillText(r, note.x, note.y + note.px * (1.1 + i * 1.45) + (1 - t) * note.px * 0.3));
      c.textAlign = 'left';
    }
  }
  for (const g of page.glyphs) {
    const t = settle((at / pace - g.delay) / g.rise);
    if (t < 1) still = false;
    if (t <= 0) continue;
    // Where the words are timed they are dim until they are sung.
    const sung = g.sungAt === null ? 1 : clamp01((now - g.sungAt + 120) / 260);
    if (sung < 1) still = false;
    c.globalAlpha = t * leave * g.alpha * (0.42 + 0.58 * sung);
    c.font = g.font;
    if (g.large && t < 1) {
      // Comes up from under its own foot, the way type rises out of a press.
      c.save();
      c.beginPath();
      c.rect(g.x - g.h, g.y - g.h * 0.04, g.w + g.h * 2, g.h * 1.08);
      c.clip();
      c.fillText(g.text, g.x, g.y + (1 - t) * g.h * 0.92 + g.px * ASCENT);
      c.restore();
    } else c.fillText(g.text, g.x, g.y + (1 - t) * g.h * 0.22 + g.px * ASCENT);
  }
  c.globalAlpha = 1;
  return still;
}

export function useSize<T extends HTMLElement>(): [React.RefObject<T | null>, number, number] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize((was) => (was[0] === el.clientWidth && was[1] === el.clientHeight ? was : [el.clientWidth, el.clientHeight]));
    read();
    const o = new ResizeObserver(read);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, size[0], size[1]];
}

/** The line being sung, set as a page rather than printed as a caption. */
export function Magazine({ lines, notes, track, grand, still, centred, strip }: {
  lines: LyricLine[];
  notes: string[] | null;
  track: string;
  /** Nothing else on the screen. */
  grand: boolean;
  /** For words that belong to no moment of the song: they arrive when shown, and stay. */
  still?: boolean;
  /** Pages keep to the middle of the height, a little above it or below. */
  centred?: boolean;
  /** Under a picture: low and wide. */
  strip?: boolean;
}) {
  const [box, w, h] = useSize<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const ready = useFaces(useMemo(() => [...new Set([...lines.map((l) => l.text), ...(notes ?? [])].join(''))].join(''), [lines, notes]));
  const timed = useMoment((ms) => lines.findLastIndex((l) => l.timeMs <= ms), [lines]);
  const index = still ? 0 : timed;
  const chorus = useMemo(() => chorusOf(lines), [lines]);
  const line = lines[index];
  const song = useMemo(() => hash(track), [track]);
  const notePx = strip ? Math.min(26, Math.max(15, h * 0.1)) : Math.min(24, Math.max(16, Math.min(w, h) * 0.024)) * (grand ? 1.15 : 1);
  // Kept clear for as long as the song has notes, so its lines don't shift about.
  const foot = notes ? notePx * (strip ? 1.6 : 3.6) : 0;
  const page = useMemo(
    () => (ready && line && !isGap(line) && w > 40 && h > 40 ? new Setter({ w, h: h - foot, song, grand, strip }).set(line, index, chorus.has(index)) : null),
    [ready, line, index, w, h, foot, song, grand, chorus, strip],
  );
  const note = useMemo(() => {
    const text = page && notes?.[index]?.trim();
    return text && text.toLowerCase() !== line!.text.trim().toLowerCase() ? setNote(text, page, notePx, w, h, strip) : null;
  }, [page, notes, index, line, notePx, w, h, strip]);

  const shift = useMemo(() => {
    if (!centred || !page) return 0;
    const foot = note ? note.y + note.rows.length * note.px * 1.45 : page.box.bottom;
    return ((h - page.box.top - foot) / 2) * 0.72;
  }, [centred, page, note, h]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const c = el.getContext('2d')!;
    const k = window.devicePixelRatio || 1;
    el.width = Math.round(w * k);
    el.height = Math.round(h * k);
    if (!page || !line) return;
    const until = lines[index + 1]?.timeMs ?? (line.sungUntilMs !== null ? line.sungUntilMs + 1500 : line.timeMs + 6000);
    const length = still ? Infinity : Math.max(300, until - line.timeMs);
    const from = performance.now();
    let done = false;
    let last = -1;
    const draw = (ms: number) => {
      const now = still ? performance.now() - from : ms;
      const at = still ? now : now - line.timeMs;
      // A page that has landed is left alone until it goes: nothing is redrawn that hasn't changed.
      if (now === last || (done && at < length - LEAVE_MS && now > last && now - last < 2000)) { if (done) last = now; return; }
      last = now;
      c.setTransform(k, 0, 0, k, 0, 0);
      c.clearRect(0, 0, w, h);
      c.translate(0, shift);
      done = drawPage(c, page, note, at, now, length);
    };
    draw(songClock.ms);
    return songClock.watch(draw);
  }, [page, note, shift, line, lines, index, w, h, still]);

  return (
    <div ref={box} className="relative size-full" aria-live="off">
      <canvas ref={canvas} className="absolute inset-0 size-full" role="img" aria-label={line?.text ?? ''} />
    </div>
  );
}
export { LINE };
