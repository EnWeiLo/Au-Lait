import { ROOT } from '@/config';
import type { LyricLine } from '@/lyrics/model';
import { useLook } from './look';

/**
 * Simplified lyrics as a reader of Traditional has them (the phone's
 * ChineseScript.kt): whole words first, single characters only for what is
 * left. The tables are OpenCC's (Apache-2.0), kept to the entries that leave a
 * line exactly as long as it was, so every word stays where its timing is.
 */
interface Tables { simplified: Set<string>; traditional: Set<string>; entries: Map<string, string>; longest: Map<string, number> }

let tables: Tables | null = null;
let opening: Promise<void> | null = null;

export function readTables(text: string): void {
  const rows = text.split('\n');
  const entries = new Map<string, string>();
  const longest = new Map<string, number>();
  for (let i = 2; i < rows.length; i++) {
    const row = rows[i]!;
    const tab = row.indexOf('\t');
    if (tab <= 0) continue;
    const key = row.slice(0, tab);
    entries.set(key, row.slice(tab + 1).replace('\r', ''));
    if ((longest.get(key[0]!) ?? 0) < key.length) longest.set(key[0]!, key.length);
  }
  tables = { simplified: new Set(rows[0]), traditional: new Set(rows[1]), entries, longest };
}

/** The tables, fetched once. Without them nothing is converted. */
export function chineseReady(): Promise<void> {
  if (tables || !useLook.getState().traditional) return Promise.resolve();
  opening ??= fetch(`${ROOT}aulait/st.txt`)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then(readTables)
    .catch(() => { opening = null; });
  return opening;
}

const KANA = /[\u3041-\u3096\u30A1-\u30FA]/;

/** Judged over the whole song, and never for Japanese, which shares many of the short forms. */
export function isSimplified(texts: string[]): boolean {
  if (!tables) return false;
  let short = 0;
  let full = 0;
  for (const text of texts) {
    if (KANA.test(text)) return false;
    for (const c of text) {
      if (tables.simplified.has(c)) short++;
      else if (tables.traditional.has(c)) full++;
    }
  }
  return short > full;
}

export function toTraditional(text: string): string {
  if (!tables) return text;
  let out = '';
  for (let at = 0; at < text.length; ) {
    let size = Math.min(tables.longest.get(text[at]!) ?? 0, text.length - at);
    let found: string | undefined;
    for (; size > 0; size--) if ((found = tables.entries.get(text.slice(at, at + size))) !== undefined) break;
    if (found === undefined) out += text[at++];
    else {
      out += found;
      at += size;
    }
  }
  return out;
}

export const texts = (all: string[]): string[] => (useLook.getState().traditional && isSimplified(all) ? all.map(toTraditional) : all);

/** Where each word sits in its line, or -1. */
export function wordStarts(line: LyricLine): number[] {
  let at = 0;
  return line.words.map((w) => {
    const from = line.text.indexOf(w.text, at);
    if (from >= 0) at = from + w.text.length;
    return from;
  });
}

function converted(line: LyricLine): LyricLine {
  const text = toTraditional(line.text);
  const starts = wordStarts(line);
  return {
    ...line,
    text,
    // Each word takes its own stretch of the finished line: alone, 头 | 发 would lose what 发 is.
    words: line.words.map((w, i) => ({ ...w, text: starts[i]! >= 0 && text.length === line.text.length ? text.slice(starts[i]!, starts[i]! + w.text.length) : toTraditional(w.text) })),
    background: line.background ? converted(line.background) : null,
  };
}

/** A song's lines as the listener reads them; the same array when there is nothing to do. */
export function traditionalLines(lines: LyricLine[]): LyricLine[] {
  if (!useLook.getState().traditional) return lines;
  return isSimplified(lines.flatMap((l) => [l.text, l.background?.text ?? ''])) ? lines.map(converted) : lines;
}
