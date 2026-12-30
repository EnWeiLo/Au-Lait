import { isGap, type LyricLine } from '@/lyrics/model';

export type Shape = 'desk' | 'phone' | 'story' | 'square';

const said = (l: LyricLine | undefined): l is LyricLine => !!l && !isGap(l) && !!l.text.trim();
/** Up to [count] lines from [at] on, the silences between them left out. */
export const cardLines = (all: LyricLine[], at: number, count: number): LyricLine[] => all.slice(at).filter(said).slice(0, count);
/** The next line with words in it, one way or the other; null at the end. */
export function cardStep(all: LyricLine[], at: number, by: 1 | -1): number | null {
  for (let i = at + by; i >= 0 && i < all.length; i += by) if (said(all[i])) return i;
  return null;
}

/** How a card whose picture goes out into the dark is divided, as shares of its height (CardFade there). */
export function fadeOf(shape: Shape, ratio: number, upright: boolean): { picture: number; from: number; gone: number; top: number; foot: number } {
  if (shape === 'square') return { picture: 1, from: 0.26, gone: 0.8, top: 0.44, foot: 0.82 };
  const picture = upright ? (shape === 'phone' ? 0.7 : 0.74) : Math.min(1, ratio);
  return { picture, from: picture * 0.48, gone: picture * 0.985, top: picture * 0.8, foot: shape === 'phone' ? 0.765 : 0.86 };
}

/** Several lines as a verse, as large as the room lets them all be at once: rows of text, and where each stands. */
export function verse(lines: string[], w: number, h: number, width: (text: string, px: number) => number): { px: number; rows: { text: string; y: number }[]; tall: number } {
  const fold = (text: string, px: number): string[] => {
    const rows: string[] = [];
    let row = '';
    for (const bit of text.trim().match(/[\u2e80-\u9fff\uac00-\ud7ff\uff00-\uffef]|[^\s\u2e80-\u9fff\uac00-\ud7ff\uff00-\uffef]+|\s+/g) ?? []) {
      if (row.trim() && width((row + bit).trimEnd(), px) > w) { rows.push(row.trimEnd()); row = bit.trimStart(); } else row += bit;
    }
    return row.trim() ? [...rows, row.trimEnd()] : rows;
  };
  const at = (px: number) => {
    const rows: { text: string; y: number }[] = [];
    let y = 0;
    let single = true;
    lines.forEach((line, n) => {
      if (n) y += px * 0.34;
      const set = fold(line, px);
      single &&= set.length === 1;
      for (const text of set) { rows.push({ text, y }); y += px * 1.36; }
    });
    return { px, rows, tall: y, single };
  };
  for (let px = 40; px >= 21; px--) { const set = at(px); if (set.single && set.tall <= h) return set; }
  for (let px = 30; px >= 12; px--) { const set = at(px); if (set.tall <= h) return set; }
  return at(12);
}

/** The most lines a card holds. */
export const CARD_LINES = 4;

/**
 * What a touch on line [on] of the song makes of the [count] lines from [at]:
 * the first touch takes that line alone, the next one near it all the way
 * there. At an end of what is taken it lets go of that line; further off it
 * starts again.
 */
export function cardPick(lines: LyricLine[], at: number, count: number, on: number, fresh: boolean): { at: number; count: number } {
  const sung = lines.flatMap((l, i) => (isGap(l) || !l.text.trim() ? [] : [i]));
  const t = sung.indexOf(on);
  const a = sung.findIndex((i) => i >= at);
  if (t < 0) return { at, count };
  const b = Math.min(sung.length, a + count) - 1;
  const take = (from: number, to: number) => ({ at: sung[from]!, count: to - from + 1 });
  if (fresh || a < 0) return take(t, t);
  if (t >= a && t <= b) return a === b ? take(a, b) : t === a ? take(a + 1, b) : t === b ? take(a, b - 1) : take(t, t);
  const [from, to] = [Math.min(a, t), Math.max(b, t)];
  const near = a === b || to - from === b - a + 1;
  return near && to - from < CARD_LINES ? take(from, to) : take(t, t);
}
