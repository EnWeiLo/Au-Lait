// From 流詞 Flowrics (github.com/EnWeiLo/folia-controller, AGPL-3.0), by way of the phone app's LyricFormats.kt.
import { inflateSync, constants } from 'node:zlib';
import { decryptBlocks } from './qrc';

/** One timed word; times are absolute milliseconds. */
export interface Word { startMs: number; durationMs: number; text: string }
export interface Line { startMs: number; words: Word[]; text: string }
export interface Timed { startMs: number; text: string }
export interface Doc { lines: Line[]; translation: Timed[] }

const LRC_TIME = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?]/;
const LRC_TIME_HEAD = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?]/;
const LRC_TAG_LINE = /^\[[a-zA-Z#]+:.*]$/;
const TIMED_LINE = /^\[(\d+),(\d+)](.*)$/;
// A word's text runs up to the next marker, so lyrics that contain "(" or "<" survive.
const YRC_WORD = /\((\d+),(\d+),-?\d+\)((?:(?!\(\d+,\d+,-?\d+\)).)*)/g;
const QRC_WORD = /((?:(?!\(\d+,\d+\)).)*)\((\d+),(\d+)\)/g;
const KRC_WORD = /<(\d+),(\d+),-?\d+>((?:(?!<\d+,\d+,-?\d+>).)*)/g;
const ENHANCED = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>/g;

export const isEmpty = (doc: Doc) => !doc.lines.some((l) => l.text.trim());
export const wordByWord = (doc: Doc) => doc.lines.length > 0 && doc.lines.filter((l) => l.words.length).length * 2 >= doc.lines.length;

const rows = (content: string) => content.replace(/\r/g, '').split('\n');
const sorted = (lines: Line[]) => lines.sort((a, b) => a.startMs - b.startMs);

function clock(m: RegExpMatchArray): number {
  const f = m[3] ?? '';
  const ms = !f ? 0 : f.length === 1 ? +f * 100 : f.length === 2 ? +f * 10 : +f.slice(0, 3);
  return +m[1]! * 60_000 + +m[2]! * 1000 + ms;
}

function trimLast(words: Word[]): Word[] {
  const last = words.at(-1);
  return last ? [...words.slice(0, -1), { ...last, text: last.text.trimEnd() }] : words;
}

/** Word timing from an enhanced-LRC line; a word lasts until the next tag (500 ms for the last). */
function enhanced(body: string): Word[] {
  const tags = [...body.matchAll(ENHANCED)];
  if (tags.length < 2) return [];
  const words: Word[] = [];
  tags.forEach((tag, i) => {
    const next = tags[i + 1];
    const text = body.slice(tag.index + tag[0].length, next?.index ?? body.length);
    if (!text) return;
    const start = clock(tag);
    words.push({ startMs: start, durationMs: Math.max(1, (next ? clock(next) : start + 500) - start), text });
  });
  return trimLast(words).filter((w) => w.text);
}

/** NetEase's credit lines are JSON in the middle of the lyrics. */
function credit(json: string): Line | null {
  try {
    const o = JSON.parse(json) as { t?: number; c?: { tx?: string }[] };
    const text = (o.c ?? []).map((x) => x.tx ?? '').join('').trim();
    return typeof o.t === 'number' && text ? { startMs: o.t, words: [], text } : null;
  } catch {
    return null;
  }
}

export function parseLrc(content: string): Doc {
  const lines: Line[] = [];
  for (const raw of rows(content)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('{')) {
      const c = credit(line);
      if (c) lines.push(c);
      continue;
    }
    if (LRC_TAG_LINE.test(line) && !LRC_TIME.test(line)) continue;
    let rest = line;
    const times: number[] = [];
    for (let m = rest.match(LRC_TIME_HEAD); m; m = rest.match(LRC_TIME_HEAD)) {
      times.push(clock(m));
      rest = rest.slice(m[0].length);
    }
    if (!times.length) continue;
    const text = rest.replace(ENHANCED, '').trim();
    const words = times.length === 1 ? enhanced(rest) : [];
    for (const t of times) lines.push({ startMs: t, words, text });
  }
  return { lines: sorted(lines), translation: [] };
}

export const parseTrack = (content: string | null | undefined): Timed[] =>
  content?.trim() ? parseLrc(content).lines.filter((l) => l.text.trim()).map(({ startMs, text }) => ({ startMs, text })) : [];

function timedLines(content: string, find: RegExp, read: (m: RegExpMatchArray, lineStart: number) => Word): Doc {
  const lines: Line[] = [];
  for (const raw of rows(content)) {
    const line = raw.trim();
    if (line.startsWith('{')) {
      const c = credit(line);
      if (c) lines.push(c);
      continue;
    }
    const m = line.match(TIMED_LINE);
    if (!m) continue;
    const start = +m[1]!;
    const body = m[3]!;
    const words = [...body.matchAll(find)].map((w) => read(w, start)).filter((w) => w.text);
    if (words.length) {
      const text = words.map((w) => w.text).join('');
      if (text.trim()) lines.push({ startMs: Math.min(start, words[0]!.startMs), words, text: text.trim() });
    } else {
      const text = body.replace(/\(\d+,\d+(?:,-?\d+)?\)|<\d+,\d+,-?\d+>/g, '').trim();
      if (text) lines.push({ startMs: start, words: [], text });
    }
  }
  return { lines: sorted(lines), translation: [] };
}

/** NetEase's word-timed lyrics. */
export const parseYrc = (content: string) => timedLines(content, YRC_WORD, (w) => ({ startMs: +w[1]!, durationMs: +w[2]!, text: w[3]! }));

/** QQ Music's, after decryption. */
export function parseQrc(content: string): Doc {
  const body = content.match(/LyricContent="([\s\S]*?)"\s*\/>/)?.[1];
  return timedLines(body ? unescapeXml(body) : content, QRC_WORD, (w) => ({ startMs: +w[2]!, durationMs: +w[3]!, text: w[1]! }));
}
export const isQrc = (content: string) => content.includes('LyricContent=') || /^\[\d+,\d+].*\(\d+,\d+\)/m.test(content);

/** Kugou's, after decryption; word offsets count from the line. */
export const parseKrc = (content: string) => timedLines(content, KRC_WORD, (w, at) => ({ startMs: at + +w[1]!, durationMs: +w[2]!, text: w[3]! }));

/** Every timed row's start, which is what Kugou's translations are counted by. */
export const krcStarts = (content: string): number[] => rows(content).flatMap((raw) => raw.trim().match(TIMED_LINE)?.[1] ?? []).map(Number);
export const krcLanguage = (content: string): string | null => content.match(/^\[language:([^\]]*)]/m)?.[1]?.trim() || null;

function ttmlTime(value: string): number | null {
  const v = value.trim();
  if (v.endsWith('ms')) return Number.parseFloat(v) || 0;
  if (v.endsWith('s')) return Math.round(Number.parseFloat(v) * 1000) || 0;
  const parts = v.split(':').map(Number);
  if (!parts.length || parts.length > 3 || parts.some(Number.isNaN)) return null;
  return Math.round(parts.reduce((sum, n) => sum * 60 + n, 0) * 1000);
}

const attr = (attrs: string, name: string) => attrs.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*"([^"]*)"`))?.[1] ?? null;
const bare = (s: string) => unescapeXml(s.replace(/<[^>]*>/g, ''));

function spanEnd(body: string, from: number): number {
  let depth = 1;
  let i = from;
  while (i < body.length) {
    const open = body.indexOf('<span', i);
    const close = body.indexOf('</span>', i);
    if (close < 0) return body.length;
    if (open >= 0 && open < close) {
      depth++;
      i = open + 5;
    } else {
      if (--depth === 0) return close;
      i = close + 7;
    }
  }
  return body.length;
}

/** The AMLL database's TTML: words in spans, with a translation span beside them. Backing vocals are left out. */
export function parseTtml(content: string): Doc {
  const lines: Line[] = [];
  const translation: Timed[] = [];
  const head = new Map<string, string>();
  for (const block of content.matchAll(/<translation\b[^>]*>([\s\S]*?)<\/translation>/g))
    for (const t of block[1]!.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
      const key = attr(t[1]!, 'for');
      const text = bare(t[2]!).trim();
      if (key && text && !head.has(key)) head.set(key, text);
    }
  for (const p of content.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)) {
    const begin = ttmlTime(attr(p[1]!, 'begin') ?? '');
    if (begin === null || attr(p[1]!, 'begin') === null) continue;
    const key = attr(p[1]!, 'itunes:key');
    const body = p[2]!;
    const words: Word[] = [];
    let told: string | null = null;
    let plain = '';
    let index = 0;
    let space = false;
    while (index < body.length) {
      const open = body.indexOf('<span', index);
      const gap = bare(open < 0 ? body.slice(index) : body.slice(index, open));
      if (gap) {
        if (!words.length) plain += gap;
        if (!gap.trim()) space = true;
        else if (words.length) words.at(-1)!.text += gap;
      }
      if (open < 0) break;
      const tagEnd = body.indexOf('>', open);
      if (tagEnd < 0) break;
      const attrs = body.slice(open + 5, tagEnd);
      const close = spanEnd(body, tagEnd + 1);
      const inner = body.slice(tagEnd + 1, close);
      index = Math.min(body.length, close + 7);
      const role = attr(attrs, 'ttm:role') ?? attr(attrs, 'role');
      if (role === 'x-translation') told = bare(inner).trim();
      else if (role !== 'x-roman' && role !== 'x-bg') {
        const a = attr(attrs, 'begin');
        const b = attr(attrs, 'end');
        const from = a === null ? null : ttmlTime(a);
        const to = b === null ? null : ttmlTime(b);
        const text = bare(inner);
        if (from !== null && to !== null && text) {
          if (space && words.length) words.at(-1)!.text += ' ';
          words.push({ startMs: from, durationMs: Math.max(1, to - from), text });
        }
      }
      space = false;
    }
    const trimmed = trimLast(words);
    const text = (trimmed.length ? trimmed.map((w) => w.text).join('') : plain).trim();
    if (!text) continue;
    const start = Math.min(begin, trimmed[0]?.startMs ?? begin);
    lines.push({ startMs: start, words: trimmed, text });
    const meaning = told ?? (key ? head.get(key) : null);
    if (meaning) translation.push({ startMs: start, text: meaning });
  }
  return { lines: sorted(lines), translation };
}

export function unescapeXml(s: string): string {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e: string) =>
    named[e] ?? String.fromCodePoint(e.startsWith('#x') ? Number.parseInt(e.slice(2), 16) : Number.parseInt(e.slice(1), 10)));
}

const KRC_KEY = [0x40, 0x47, 0x61, 0x77, 0x5e, 0x32, 0x74, 0x47, 0x51, 0x36, 0x31, 0x2d, 0xce, 0xd2, 0x6e, 0x69];
const inflate = (data: Buffer) => inflateSync(data, { finishFlush: constants.Z_SYNC_FLUSH }).toString('utf8');

/** Kugou's download: four bytes of name, then compressed text under a repeating key. */
export function decryptKrc(base64: string): string {
  const raw = Buffer.from(base64, 'base64');
  if (raw.length <= 4) throw new Error('KRC too short');
  return inflate(Buffer.from(raw.subarray(4).map((b, i) => b ^ KRC_KEY[i % KRC_KEY.length]!)));
}

export const decryptQrc = (hex: string): string => inflate(decryptBlocks(Buffer.from(hex.trim(), 'hex')));
