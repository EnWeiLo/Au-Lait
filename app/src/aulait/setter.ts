import type { LyricLine } from '@/lyrics/model';
import { isGap, isWordSynced } from '@/lyrics/model';
import type { CoverMap } from './tone';
import { wordStarts } from './chinese';

/**
 * Sets one line of a song as a page (the phone's MagazineLyrics.kt): one word
 * large, the rest small beside it, in a manner the song keeps from start to
 * finish. A line that comes back, as a chorus does, takes the whole page. Pure
 * layout: nothing here knows about time passing.
 */
export const SERIF = '"Au Lait Serif", "Noto Serif TC", "Noto Serif CJK TC", "Source Han Serif TC", PMingLiU, serif';
/** The face's own measure of a line, and how far down it the letters stand. */
export const LINE = 1.437;
export const ASCENT = 1.151;

export interface Glyph {
  text: string; font: string; x: number; y: number; w: number; h: number; px: number;
  large: boolean; alpha: number; delay: number; rise: number; sungAt: number | null;
}
export interface Box { left: number; top: number; right: number; bottom: number }
export interface Page { glyphs: Glyph[]; rule: [number, number, number, number] | null; box: Box }

interface Slug { text: string; at: number; space: boolean; wordEnd: boolean }
type Manner = 'foot' | 'column' | 'step' | 'corner';
type Sung = (at: number) => number | null;

const LEAD = 1.55;
const STOPS = '，、。；：？！…～「」『』（）()《》〈〉【】,;:?!"“”~·♪';
const stop = (c: string) => STOPS.includes(c) || /\s/.test(c);
export const isCjk = (c: string) => /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3\uf900-\ufaff]/.test(c);
const WEAK = new Set(
  ('的 了 著 是 在 我 你 他 她 它 我們 你們 他們 這 那 這個 那個 也 就 都 還 和 與 跟 把 被 讓 給 會 要 不 沒 沒有 很 太 再 又 啊 啦 嗎 吧 呢 喔 呀 哦 ' +
    '们 我们 你们 他们 这 这个 那个 还 让 给 会 没 没有 吗 一個 一个 什麼 什么 ' +
    'the a an of to in on and or is are am i you me my it that this for with be we your so but').split(' '),
);
const TAILS = '的了著啊啦嗎吧呢喔呀哦麼么吗';

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('zh-Hant-TW', { granularity: 'word' }) : null;
/** Where words end, by the browser's own dictionary. */
const breaks = (text: string): number[] => (segmenter ? [...segmenter.segment(text)].map((s) => s.index + s.segment.length) : [...text].map((_, i) => i + 1));

/** The stretch of [text] to set large: the last word with some weight to it. */
export function keyWord(text: string): [number, number] {
  let best: { from: number; to: number; score: number } | null = null;
  const offer = (a0: number, b0: number) => {
    let a = a0;
    let b = b0;
    while (a < b && stop(text[a]!)) a++;
    while (b > a && stop(text[b - 1]!)) b--;
    while (b - a > 1 && text[a] === '的') a++;
    // A particle left alone after the big word is an orphan: at the end of a phrase it stays.
    const closes = b === text.length || stop(text[b]!);
    if (!closes || b - a > 5) while (b - a > 1 && TAILS.includes(text[b - 1]!)) b--;
    if (b <= a) return;
    const word = text.slice(a, b);
    const n = b - a;
    let s = (a / text.length) * 1.4;
    s += isCjk(word[0]!) ? ({ 1: 0.4, 2: 2.6, 3: 2.8, 4: 2.5, 5: 0.6 }[n] ?? -3) : Math.min(n, 9) * 0.32;
    // って and いた hold a Japanese line together; the weight is in its kanji and katakana.
    if (/^[\u3040-\u309f]+$/.test(word)) s -= 2.6;
    if (WEAK.has(word.toLowerCase())) s -= 4;
    if (!best || s > best.score) best = { from: a, to: b, score: s };
  };
  for (const m of text.matchAll(/[^\s，、。；：？！…,;?!]+/g)) {
    const phrase = m[0];
    const at = m.index;
    if (!isCjk(phrase[0]!) || phrase.length <= 4) {
      offer(at, at + phrase.length);
      continue;
    }
    let start = 0;
    let words = 0;
    for (const end of breaks(phrase)) {
      if (end - start >= 2 && end - start <= 5) words++;
      // 醒 and 著, 回來 and 啦: a particle goes with the word before it.
      offer(at + start, at + end + (end < phrase.length && TAILS.includes(phrase[end]!) && end + 1 === phrase.length ? 1 : 0));
      start = end;
    }
    if (!words) {
      let tail = phrase.length;
      while (tail > 3 && TAILS.includes(phrase[tail - 1]!)) tail--;
      offer(at + tail - 2, at + tail);
    }
  }
  const won = best as { from: number; to: number } | null;
  return won ? [won.from, won.to] : [0, text.length];
}

/** Lines sung more than once. */
export function chorusOf(lines: LyricLine[]): Set<number> {
  const key = (l: LyricLine) => l.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const counts = new Map<string, number>();
  for (const l of lines) if (!isGap(l)) counts.set(key(l), (counts.get(key(l)) ?? 0) + 1);
  const out = lines.flatMap((l, i) => (!isGap(l) && counts.get(key(l))! >= 2 ? [i] : []));
  // Most of the song repeating is a chant, not a chorus, and a page of nothing but headlines.
  return new Set(out.length > lines.filter((l) => !isGap(l)).length * 0.6 ? out.filter((_, i) => i % 3 === 0) : out);
}

export function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  return h >>> 0;
}

const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
let context: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();
export function forgetWidths() { widths.clear(); }

/** Width of [text] at 100 px. */
function wide(text: string, heavy: boolean): number {
  const key = (heavy ? '6' : '3') + text;
  let w = widths.get(key);
  if (w === undefined) {
    context ??= document.createElement('canvas').getContext('2d')!;
    context.font = `${heavy ? 600 : 300} 100px ${SERIF}`;
    w = context.measureText(text).width;
    if (widths.size > 6000) widths.clear();
    widths.set(key, w);
  }
  return w;
}

export interface Paper { w: number; h: number; song: number; /** Over a picture, small type is set heavier. */ firm?: boolean; grand?: boolean; /** A low, wide space under a picture: a row or two, in the middle. */ strip?: boolean }

export class Setter {
  private readonly side: number;
  private readonly gutter: number;
  private readonly grow: number;
  readonly small: number;

  constructor(private readonly p: Paper) {
    this.side = Math.min(p.w, p.h);
    this.gutter = p.w * 0.065;
    this.grow = p.grand ? 1.3 : 1;
    this.small = Math.min(Math.max(this.side * 0.05, 15), p.grand && this.side > 1000 ? 30 : 23) * this.grow;
  }

  set(line: LyricLine, index: number, chorus: boolean, map: CoverMap | null = null): Page {
    const text = line.text.trim();
    const lead = line.text.indexOf(text);
    const [from, to] = keyWord(text);
    const before = this.units(text, 0, from, lead);
    const hero = this.units(text, from, to, lead);
    const after = this.units(text, to, text.length, lead);
    if (!hero.length) return { glyphs: [], rule: null, box: { left: 0, top: 0, right: 0, bottom: 0 } };
    const upright = hero.every((s) => isCjk(s.text[0]!)) && hero.length <= 5;
    const all = [...before, ...hero, ...after];
    const sung = times(line);
    if (this.p.strip) return this.strip(before, hero, after, sung);
    if (chorus && all.length <= 18) return this.full(all, hero, sung, index);
    // Two manners to a song, taken in turn; the cover may overrule which.
    const { song } = this.p;
    const pair: Manner[] = song % 3 === 0 ? ['foot', 'step'] : song % 3 === 1 ? ['column', 'corner'] : ['step', 'column'];
    const kept = pair.filter((m) => upright || m !== 'column');
    const pool: Manner[] = kept.length ? kept : ['foot'];
    const turn = (index * 5 + (song >>> 4)) % pool.length;
    const pages = pool.flatMap((_, i) => {
      const m = pool[(turn + i) % pool.length]!;
      return [false, true].map((flip) => this.page(m, index % 3 === 2 ? !flip : flip, before, hero, after, sung));
    });
    if (!map) return pages[0]!;
    const cost = pages.map((p, i) => map.busy(p.box, this.p.w, this.p.h) + i * 0.05);
    return pages[cost.indexOf(Math.min(...cost))]!;
  }

  private page(m: Manner, flip: boolean, before: Slug[], hero: Slug[], after: Slug[], sung: Sung): Page {
    const { w, h } = this.p;
    const { side, gutter, grow, small } = this;
    const out: Glyph[] = [];
    const count = before.length + hero.length;
    const heroWidth = this.widthOf(hero, 1);
    let rule: Page['rule'] = null;
    if (m === 'foot') {
      const big = Math.min((w - gutter * 2) / heroWidth, side * 0.27 * grow, h * 0.3);
      const tail = this.rows(after, small, w - gutter * 2);
      const head = this.rows(before, small, w * 0.7);
      const block = head.length * small * LEAD + small * 0.9 + big * 1.22 + tail.length * small * LEAD;
      let y = flip ? h * 0.1 : h - gutter - block;
      head.forEach((row, i) => out.push(...this.row(row, small, gutter, y + i * small * LEAD, 0, before, sung)));
      y += head.length * small * LEAD + small * 0.45;
      if (head.length) rule = [gutter, y, gutter + w * 0.16, y];
      y += small * 0.45;
      out.push(...this.row(hero, big, gutter - big * 0.05, y, before.length, hero, sung, true));
      y += big * 1.22;
      tail.forEach((row, i) => out.push(...this.row(row, small, gutter, y + i * small * LEAD, count, after, sung)));
    } else if (m === 'column') {
      const big = Math.min((h * 0.74) / (hero.length * 1.08), Math.min(w * 0.25, side * 0.27) * grow);
      const x = flip ? gutter + small * 1.7 * this.columns(before, h * 0.55) : w - gutter - big;
      const y = h * 0.1;
      hero.forEach((u, i) => out.push(this.glyph(u, big, false, x + (big - this.width(u, big, false)) / 2, y + i * big * 1.08, before.length + i, true, sung)));
      // Read right to left: what comes first hangs to the left of the big word, and what follows beyond it.
      let cx = this.hang(before, x - small * 1.9, y + big * 0.12, h * 0.55, 0, sung, out);
      cx = this.hang(after, cx - (before.length ? small * 0.5 : 0), y + big * 0.12 + small * 2.2, h * 0.62, count, sung, out);
    } else if (m === 'step') {
      const big = Math.min((w * 0.8) / heroWidth, side * 0.24 * grow, h * 0.28);
      const y0 = flip ? h * 0.46 : h * 0.14;
      const head = this.rows(before, small, w * 0.62);
      head.forEach((row, i) => out.push(...this.row(row, small, gutter, y0 + i * small * LEAD, 0, before, sung)));
      const y = y0 + head.length * small * LEAD + small * 0.7;
      const x = w - gutter - heroWidth * big;
      if (head.length && x - gutter > small * 2) rule = [gutter, y + big * 0.62, x - small, y + big * 0.62];
      out.push(...this.row(hero, big, x, y, before.length, hero, sung, true));
      this.rows(after, small, w * 0.62).forEach((row, i) =>
        out.push(...this.row(row, small, w - gutter - this.widthOf(row, small), y + big * 1.25 + small * 0.3 + i * small * LEAD, count, after, sung)));
    } else {
      const big = Math.min((w * 0.86) / heroWidth, side * 0.25 * grow, h * 0.28);
      const head = this.rows(before, small, w * 0.6);
      const tail = this.rows(after, small, w * 0.6);
      const y = flip ? h * 0.09 : h - gutter - big * 1.2 - tail.length * small * LEAD;
      out.push(...this.row(hero, big, flip ? gutter - big * 0.05 : w - gutter - heroWidth * big, y, before.length, hero, sung, true));
      const hy = flip ? y + big * 1.25 : y - head.length * small * LEAD - small * 0.3;
      const at = (r: Slug[]) => (flip ? gutter : w - gutter - this.widthOf(r, small));
      head.forEach((r, i) => out.push(...this.row(r, small, at(r), hy + i * small * LEAD, 0, before, sung)));
      const ty = flip ? hy + head.length * small * LEAD : y + big * 1.2;
      tail.forEach((r, i) => out.push(...this.row(r, small, at(r), ty + i * small * LEAD, count, after, sung)));
    }
    return { glyphs: out, rule, box: boxOf(out) };
  }

  /** One line across, the word that counts standing up out of it; two where one would have to be small. */
  private strip(before: Slug[], hero: Slug[], after: Slug[], sung: Sung): Page {
    const { w, h, song } = this.p;
    const room = w - this.gutter * 2;
    const out: Glyph[] = [];
    const across = (before.length ? this.widthOf(before, 1) + 0.5 : 0) + (after.length ? this.widthOf(after, 1) + 0.5 : 0);
    const size = (rows: number) => {
      const small = Math.min(34, Math.max(17, h * (rows === 1 ? 0.17 : 0.15)));
      const left = rows === 1 ? room - across * small : room - (after.length ? (this.widthOf(after, 1) + 0.5) * small : 0);
      return [small, Math.min(h * (rows === 1 ? 0.5 : 0.42), left / this.widthOf(hero, 1))] as const;
    };
    const rows = size(1)[1] >= h * 0.3 || !before.length ? 1 : 2;
    const [small, wanted] = size(rows);
    // Too long even so: everything comes down together until it goes in.
    const big = Math.max(wanted, small * 1.25);
    const spare = rows === 1 ? room / (across * small + this.widthOf(hero, big)) : room / (this.widthOf(hero, big) + (after.length ? (this.widthOf(after, 1) + 0.5) * small : 0));
    const k = Math.min(1, spare, rows === 2 ? room / this.widthOf(before, small) : 1);
    const lay = (parts: [Slug[], number, boolean, number][], foot: number, lean: number) => {
      const total = sum(parts.map(([u, px]) => this.widthOf(u, px))) + (parts.length - 1) * small * k * 0.5;
      let x = this.gutter + (room - total) * lean;
      for (const [units, px, large, order] of parts) {
        units.forEach((u, i) => { out.push(this.glyph(u, px, false, x, foot - px * ASCENT, order + i, large, sung)); x += this.advance(u, px); });
        x += small * k * 0.5;
      }
    };
    const [s, b] = [small * k, big * k];
    const tail: [Slug[], number, boolean, number][] = after.length ? [[after, s, false, before.length + hero.length]] : [];
    const height = b * 1.1 + (rows === 2 ? s * LEAD : 0);
    const foot = (h - height) / 2 + height - b * 0.18;
    // Songs differ in which way their lines lean, as pages do.
    const lean = [0.5, 0.42, 0.58][song % 3]!;
    if (rows === 2) {
      lay([[before, s, false, 0]], foot - b * 0.98, lean);
      lay([[hero, b, true, before.length], ...tail], foot, lean);
    } else lay([...(before.length ? [[before, s, false, 0] as [Slug[], number, boolean, number]] : []), [hero, b, true, before.length], ...tail], foot, lean);
    return { glyphs: out, rule: null, box: boxOf(out) };
  }

  /** The whole line large, in rows that lean on alternate margins. */
  private full(all: Slug[], hero: Slug[], sung: Sung, index: number): Page {
    const { w, h } = this.p;
    const total = this.widthOf(all, 1);
    const wanted = total <= 4.5 ? 1 : total <= 9 ? 2 : total <= 14 ? 3 : 4;
    const fits = (rows: Slug[][]) =>
      Math.min((w - this.gutter * 2) / Math.max(...rows.map((r) => this.widthOf(r, 1))), (h * 0.8) / (rows.length * 1.16), this.side * 0.25 * this.grow);
    // With the screen to itself, however many rows let it be largest.
    const tries = this.p.grand ? [1, 2, 3, 4, 5, 6].map((n) => this.balance(all, n)) : [this.balance(all, wanted)];
    const parts = tries.reduce((a, b) => (fits(b) > fits(a) + 0.01 ? b : a));
    const big = fits(parts);
    const y0 = (h - parts.length * big * 1.16) * (index % 2 === 0 ? 0.42 : 0.62);
    const heavy = new Set(hero.map((s) => s.at));
    const out: Glyph[] = [];
    let done = 0;
    parts.forEach((part, i) => {
      const x = (i + index) % 2 === 0 ? this.gutter : w - this.gutter - this.widthOf(part, big);
      out.push(...this.row(part, big, x, y0 + i * big * 1.16, done, part, sung, true, (s) => heavy.has(s.at)));
      done += part.length;
    });
    return { glyphs: out, rule: null, box: boxOf(out) };
  }

  private row(units: Slug[], px: number, x: number, y: number, order: number, of: Slug[], sung: Sung, large = false, heavy: (s: Slug) => boolean = () => false): Glyph[] {
    let cx = x;
    return units.map((u) => {
      // Large type carries its line's air above it; that much closer to what it follows.
      const g = this.glyph(u, px, heavy(u) || (!!this.p.firm && !large), cx, large ? y - px * 0.16 : y, order + of.indexOf(u), large, sung);
      cx += this.advance(u, px);
      return g;
    });
  }

  /** Small text beside an upright word: upright too, except where the script can't be. Returns the next column's place. */
  private hang(units: Slug[], x: number, y: number, room: number, order: number, sung: Sung, out: Glyph[]): number {
    if (!units.length) return x;
    const { small, gutter } = this;
    if (units.some((u) => !isCjk(u.text[0]!))) {
      this.rows(units, small, Math.max(x - gutter, this.p.w * 0.3)).forEach((r, i) =>
        out.push(...this.row(r, small, Math.max(gutter, x + small - this.widthOf(r, small)), y + i * small * LEAD, order, units, sung)));
      return x - small * 1.7;
    }
    const per = Math.max(1, Math.floor(room / (small * 1.22)));
    let cx = x;
    for (let c = 0; c < units.length; c += per) {
      units.slice(c, c + per).forEach((u, i) =>
        out.push(this.glyph(u, small, !!this.p.firm, cx + (small - this.width(u, small, !!this.p.firm)) / 2, y + i * small * 1.22, order + c + i, false, sung)));
      cx -= small * 1.7;
    }
    return cx;
  }

  private columns(units: Slug[], room: number): number {
    return units.length ? 1 + Math.floor((units.length - 1) / Math.max(1, Math.floor(room / (this.small * 1.22)))) : 1;
  }

  private width = (u: Slug, px: number, heavy: boolean) => (wide(u.text, heavy) * px) / 100;

  private glyph(u: Slug, px: number, heavy: boolean, x: number, y: number, order: number, large: boolean, sung: Sung): Glyph {
    return {
      text: u.text, font: `${heavy ? 600 : 300} ${px.toFixed(2)}px ${SERIF}`, px, x, y, w: this.width(u, px, heavy), h: px * LINE, large,
      alpha: large || this.p.firm ? 1 : 0.86, delay: order * (large ? 70 : 42), rise: large ? 900 : 640, sungAt: sung(u.at),
    };
  }

  /** Small type set heavier takes more room, too. */
  private advance = (u: Slug, px: number) => (isCjk(u.text[0]!) ? px * 1.02 * u.text.length : this.width(u, px, !!this.p.firm && px === this.small)) + (u.space ? px * 0.26 : 0);
  private widthOf = (units: Slug[], px: number) => Math.max(0.01, sum(units.map((u) => this.advance(u, px))));

  private rows(units: Slug[], px: number, room: number): Slug[][] {
    const out: Slug[][] = [];
    let used = 0;
    for (const u of units) {
      const a = this.advance(u, px);
      if (!out.length || used + a > room) { out.push([u]); used = a; } else { out.at(-1)!.push(u); used += a; }
    }
    return out;
  }

  /** [n] rows of near enough the same width, broken at a space where there is one close by. */
  private balance(units: Slug[], n: number): Slug[][] {
    if (n <= 1 || units.length <= n) return [units];
    const out: Slug[][] = [];
    let rest = units;
    for (let left = n; left >= 2; left--) {
      const goal = this.widthOf(rest, 1) / left;
      let used = 0;
      let best = 1;
      let least = Infinity;
      for (let i = 0; i < rest.length - 1; i++) {
        used += this.advance(rest[i]!, 1);
        const s = Math.abs(used - goal) + (rest[i]!.space ? -1.3 : rest[i]!.wordEnd ? 0 : 2.2);
        if (s < least) { least = s; best = i + 1; }
      }
      out.push(rest.slice(0, best));
      rest = rest.slice(best);
      if (rest.length <= 1) break;
    }
    if (rest.length) out.push(rest);
    return out;
  }

  private units(text: string, from: number, to: number, lead: number): Slug[] {
    const out: Slug[] = [];
    const all = breaks(text);
    // One character at a time is no dictionary talking.
    const ends = all.length >= text.length ? null : new Set(all);
    for (let i = from; i < to; ) {
      const c = text[i]!;
      if (stop(c)) {
        if (out.length) out.at(-1)!.space = true;
        i++;
      } else if (isCjk(c)) {
        out.push({ text: c, at: i + lead, space: false, wordEnd: !ends || ends.has(i + 1) });
        i++;
      } else {
        const start = i;
        while (i < to && !stop(text[i]!) && !isCjk(text[i]!)) i++;
        out.push({ text: text.slice(start, i), at: start + lead, space: false, wordEnd: true });
      }
    }
    return out;
  }
}

const boxOf = (g: Glyph[]): Box => ({
  left: Math.min(...g.map((x) => x.x)), top: Math.min(...g.map((x) => x.y)),
  right: Math.max(...g.map((x) => x.x + x.w)), bottom: Math.max(...g.map((x) => x.y + x.h)),
});

/** When the character at a place in the line is sung; null where the words have no times. */
function times(line: LyricLine): Sung {
  if (!isWordSynced(line)) return () => null;
  const starts = wordStarts(line);
  return (at) => {
    const i = starts.findIndex((s, k) => s >= 0 && at >= s && at < s + line.words[k]!.text.length);
    if (i < 0) return null;
    const word = line.words[i]!;
    const into = at - starts[i]!;
    const part = word.syllables.find((s) => into >= s.startChar && into < s.endChar);
    if (part) return part.startMs + ((part.endMs - part.startMs) * (into - part.startChar)) / Math.max(1, part.endChar - part.startChar);
    return word.startMs + ((word.endMs - word.startMs) * into) / Math.max(1, word.text.length);
  };
}

/**
 * One line's page for a card, made to stay inside its room (LyricCard.kt's
 * cardPage): how small it has to be drawn, and how far down. On the [floor]
 * the words stand as low as they can, for there is a picture above them.
 */
export function cardPage(line: LyricLine, index: number, paper: Paper, floor: boolean): { page: Page; k: number; drop: number } {
  for (let k = 1; ; k *= 0.93) {
    const page = new Setter({ ...paper, w: paper.w / k }).set(line, index, false);
    if ((page.box.bottom - page.box.top) * k <= paper.h - 10 || k < 0.4) {
      const lowest = paper.h - 10 - page.box.bottom * k;
      return { page, k, drop: floor ? lowest : Math.min(Math.max(0, -page.box.top * k), lowest) };
    }
  }
}
