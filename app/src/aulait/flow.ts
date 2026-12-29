// Shapes what 流詞 finds (desktop/src/aulait/flow.ts) into this player's lyrics. From the phone app's FlowLyrics.kt
// and LyricPairing.kt, which come from Flowrics (AGPL-3.0).
import { desktop } from '@/desktop';
import { getBridge, hasCapability } from '@/extension/bridge';
import { normalizedSyllables, type LyricLine, type LyricWord } from '@/lyrics/model';
import { artistForLyricsSearch, forLyricsSearch } from '@/lyrics/sources';
import { chineseReady, isSimplified, toTraditional, traditionalLines } from './chinese';
import { useLook } from './look';

export interface FlowWord { startMs: number; durationMs: number; text: string }
export interface FlowDoc { lines: { startMs: number; words: FlowWord[]; text: string }[]; translation: { startMs: number; text: string }[] }
export interface FlowQuery { title: string; artist: string; album: string; durationMs: number }
export interface FlowCandidate extends FlowQuery { source: string; id: string; extra: Record<string, string>; score: number; accepted: boolean }
export interface FlowApi {
  find(query: FlowQuery): Promise<{ candidate: FlowCandidate; doc: FlowDoc } | null>;
  search(query: FlowQuery): Promise<FlowCandidate[]>;
  fetch(candidate: FlowCandidate): Promise<FlowDoc | null>;
}
/** Au Lait's extension answers for a web page, which can't ask those sources itself. */
const overBridge: FlowApi = (() => {
  const ask = (what: 'find' | 'search' | 'fetch') => async (about: unknown) => (await getBridge()!.call('aulait.lyrics', { ask: what, about })).answer;
  return { find: ask('find'), search: ask('search'), fetch: ask('fetch') } as FlowApi;
})();
const api = (): FlowApi | undefined => desktop?.aulait?.lyrics ?? (hasCapability('aulait.lyrics') ? overBridge : undefined);
export const flowAvailable = () => !!api();

export const sourceName = (source: string): string =>
  ({ netease: '網易雲', qq: 'QQ 音樂', kugou: '酷狗', lrclib: 'LRCLIB', 'amll-ncm': 'AMLL', 'amll-qq': 'AMLL' })[source] ?? source;
const norm = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

// ---- what to look for ----

const QUOTED = /[「『《]([^」』》]+)[」』》]/;
const PACKAGING = /official|music|video|audio|lyrics?|m\/?v|hd|4k|full|ver\.?|官方|完整版|歌詞|動態|高音質|[\p{P}\p{S}\s]/giu;
const DASHED = /^(.+?)\s+[-–—]\s+(.+)$/;
const LABELLED = /^(?:\[[^\]]*]\s*)?(.+?)\s*['‘"“](.+?)['’"”]\s*(?:official\s*)?(?:m\/?v|music video|video|performance.*|lyric.*).*$/i;
const CHANNEL = /\s*(official\s*(youtube)?\s*(channel)?|vevo|公式.*|官方.{0,4}頻道|官方频道)\s*$/i;

/** A video is often called 歌手「歌名」 Official Video: there the song is what is quoted. */
export function flowQuery(title: string, artist: string, durationMs: number, album: string | null): FlowQuery {
  const rest = { album: album ?? '', durationMs };
  const name = forLyricsSearch(title);
  const by = artistForLyricsSearch(artist).replace(CHANNEL, '').trim() || artist;
  const dashed = name.match(DASHED);
  if (dashed && !QUOTED.test(dashed[1]!) && !dashed[1]!.includes('(')) {
    const a = norm(dashed[1]!);
    const b = norm(by);
    if (a.length > 1 && b && (b.includes(a) || a.includes(b))) return { title: dashed[2]!.trim(), artist: by, ...rest };
  }
  const labelled = title.trim().match(LABELLED);
  if (labelled) return { title: labelled[2]!.trim(), artist: labelled[1]!.trim(), ...rest };
  const quoted = name.match(QUOTED)?.[1]?.trim();
  if (quoted) {
    let left = name.replace(new RegExp(QUOTED, 'g'), ' ');
    for (const part of [by, ...by.split(/[/,、&× ]/).map((p) => p.trim()).filter((p) => p.length > 1).sort((x, y) => y.length - x.length)])
      left = left.split(new RegExp(part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).join(' ');
    if (left.replace(/[(（][^)）]*[)）]/g, '').replace(PACKAGING, '').length <= 2) return { title: quoted, artist: by, ...rest };
  }
  return { title: name, artist: by, ...rest };
}

// ---- shaping ----

const CREDIT = /^\s*(作?[词詞]|作?曲|[编編]曲|制作人?|製作人?|监制|監製|混音|母[带帶]|录音.{0,3}|錄音.{0,3}|吉他|贝斯|貝斯|鼓|和[声聲].{0,2}|配唱.{0,3}|出品.{0,2}|[发發]行.{0,2}|OP|SP|Lyrics?(\s+by)?|Composed?(\s+by)?|Composer|Arrang\w*(\s+by)?|Produced?r?(\s+by)?|Written by)\s*[:：].*$/i;
const latin = (c: string) => c === "'" || c === '’' || (/\p{L}/u.test(c) && c.codePointAt(0)! < 0x250);

/** Pieces of one Latin word are put back together: "e" and "nough" are laid out as one, and sung as two. */
function words(pieces: FlowWord[]): LyricWord[] {
  const groups: FlowWord[][] = [];
  for (const p of pieces) {
    if (!p.text.trim()) continue;
    const last = groups.at(-1)?.at(-1)?.text;
    if (last && latin(last.at(-1)!) && latin(p.text[0]!)) groups.at(-1)!.push(p);
    else groups.push([p]);
  }
  return groups.map((group) => {
    const whole = group.map((g) => g.text).join('');
    const text = whole.trim();
    const lead = whole.length - whole.trimStart().length;
    let at = 0;
    const parts = group.map((g) => {
      const startChar = Math.max(0, at - lead);
      at += g.text.length;
      return { startMs: g.startMs, endMs: g.startMs + g.durationMs, startChar, endChar: Math.min(at - lead, text.length) };
    });
    const last = group.at(-1)!;
    return { startMs: group[0]!.startMs, endMs: last.startMs + last.durationMs, text, syllables: normalizedSyllables(parts, text) };
  });
}

export function shown(doc: FlowDoc): LyricLine[] | null {
  const lines = doc.lines
    // "歌名 - 歌手" at the very top is no lyric either.
    .filter((l, i) => !CREDIT.test(l.text) && !(i === 0 && l.startMs < 2000 && /\S\s+[-–]\s+\S/.test(l.text)))
    .map((l): LyricLine => {
      const last = l.words.at(-1);
      return { timeMs: l.startMs, text: l.text.trim(), words: words(l.words), sungUntilMs: last ? last.startMs + last.durationMs : null, background: null, alignment: 'start' };
    });
  return lines.some((l) => l.text) ? traditionalLines(lines) : null;
}

export async function flowLines(title: string, artist: string, durationMs: number, album: string | null): Promise<LyricLine[] | null> {
  await chineseReady();
  const found = await api()?.find(flowQuery(title, artist, durationMs, album)).catch(() => null);
  return found ? shown(found.doc) : null;
}

export async function candidateLines(c: FlowCandidate): Promise<{ lines: LyricLine[]; wordByWord: boolean; translated: boolean } | null> {
  await chineseReady();
  const doc = await api()?.fetch(c).catch(() => null);
  const lines = doc && shown(doc);
  return lines ? { lines, wordByWord: lines.some((l) => l.words.length), translated: !!doc!.translation.length } : null;
}

export const flowCandidates = async (query: FlowQuery): Promise<FlowCandidate[]> => {
  const all = (await api()?.search(query).catch(() => [])) ?? [];
  return all.slice(0, 14);
};

// ---- the listener's own choice ----

const CHOICES = 'aulait:choices';
type Choices = Record<string, FlowCandidate | 'none'>;
const choices = (): Choices => {
  try {
    return JSON.parse(localStorage.getItem(CHOICES) ?? '{}') as Choices;
  } catch {
    return {};
  }
};
export const choiceOf = (videoId: string): FlowCandidate | 'none' | null => choices()[videoId] ?? null;
export function choose(videoId: string, choice: FlowCandidate | 'none' | null): void {
  const all = choices();
  delete all[videoId];
  if (choice) all[videoId] = choice;
  const kept = Object.entries(all).slice(-500);
  localStorage.setItem(CHOICES, JSON.stringify(Object.fromEntries(kept)));
}

// ---- translations ----

const FOREIGN_WORD = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ؀-ۿऀ-๿Ḁ-ỿ]+/g;

/** Whether a reader of Chinese would want these translated. */
export function foreign(lines: LyricLine[]): boolean {
  const text = lines.map((l) => l.text).join('').replace(/[^\p{L}]/gu, '');
  if (text.length < 8) return false;
  const han = text.match(/[\u3400-\u9fff]/g)?.length ?? 0;
  const other = text.match(/[\u3040-\u30ff\uac00-\ud7a3]/g)?.length ?? 0;
  // Counted in words: one English word is as long as a line of Chinese.
  const spelt = lines.reduce((sum, l) => sum + (l.text.match(FOREIGN_WORD)?.length ?? 0), 0);
  // Kana or hangul in any number is Japanese or Korean, however much of it is kanji.
  return (other > (han + other) * 0.08 && other > 6) || han < spelt * 1.2;
}

/** The longest run of characters, in order, that both have. */
function common(a: string, b: string): [number, number][] {
  const w = b.length + 1;
  const step = new Uint8Array((a.length + 1) * w);
  let below = new Uint16Array(w);
  for (let i = a.length - 1; i >= 0; i--) {
    const row = new Uint16Array(w);
    for (let j = b.length - 1; j >= 0; j--) {
      if (a[i] === b[j]) { row[j] = below[j + 1]! + 1; step[i * w + j] = 1; }
      else if (below[j]! >= row[j + 1]!) { row[j] = below[j]!; step[i * w + j] = 2; }
      else { row[j] = row[j + 1]!; step[i * w + j] = 3; }
    }
    below = row;
  }
  const out: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    const s = step[i * w + j];
    if (s === 1) out.push([i++, j++]);
    else if (s === 2) i++;
    else j++;
  }
  return out;
}

function spell(all: string[]): [string, number[]] {
  let text = '';
  const line: number[] = [];
  all.forEach((t, i) => {
    for (const c of t.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')) {
      text += c;
      for (let k = 0; k < c.length; k++) line.push(i);
    }
  });
  return [text, line];
}

/**
 * Puts a translation found on one service under lines that came from another.
 * Neither line numbers nor times can be trusted to agree; the words can. One
 * entry per line, blank where there is none; null when it isn't the same song.
 */
export function pair(lines: string[], told: { text: string; meaning: string }[]): string[] | null {
  const [mine, mineLine] = spell(lines);
  const [theirs, theirLine] = spell(told.map((t) => t.text));
  if (!mine || !theirs || mine.length > 5000 || theirs.length > 5000) return null;
  const shared = new Map<number, number>();
  for (const [i, j] of common(mine, theirs)) {
    const key = mineLine[i]! * 65536 + theirLine[j]!;
    shared.set(key, (shared.get(key) ?? 0) + 1);
  }
  const size = (of: number[], n: number) => of.reduce((out, l) => (out[l]!++, out), new Array<number>(n).fill(0));
  const a = size(mineLine, lines.length);
  const b = size(theirLine, told.length);
  const out = lines.map(() => [] as number[]);
  for (const [key, count] of shared) {
    const i = Math.floor(key / 65536);
    const j = key % 65536;
    // Most of the shorter of the two has to be there; stray letters in common are not a match.
    if ((count >= 2 && count >= Math.min(a[i]!, b[j]!) * 0.6) || (count === a[i] && count === b[j])) out[i]!.push(j);
  }
  const sung = lines.map((_, i) => i).filter((i) => a[i]! > 0);
  if (sung.filter((i) => out[i]!.length).length < sung.length * 0.5) return null;
  const notes = out.map((js) => [...new Set(js.sort((x, y) => x - y).map((j) => told[j]!.meaning.trim()).filter(Boolean))].join('　'));
  return notes.filter(Boolean).length >= sung.length * 0.4 ? notes : null;
}

function paired(doc: FlowDoc | null, lines: LyricLine[]): string[] | null {
  if (!doc?.translation.length) return null;
  const script = useLook.getState().traditional && isSimplified(doc.translation.map((t) => t.text)) ? toTraditional : (t: string) => t;
  const told = doc.lines.filter((l) => l.text.trim()).map((l) => {
    const near = doc.translation.reduce<{ startMs: number; text: string } | null>((best, t) => (!best || Math.abs(t.startMs - l.startMs) < Math.abs(best.startMs - l.startMs) ? t : best), null);
    // QQ writes "//" where a line was left untranslated.
    return { text: l.text, meaning: near && Math.abs(near.startMs - l.startMs) <= 400 && /[\p{L}\p{N}]/u.test(near.text) ? script(near.text) : '' };
  });
  return pair(lines.map((l) => l.text), told);
}

/** Somebody's translation of [lines], line for line; null when nobody wrote one. */
export async function writtenNotes(videoId: string, query: FlowQuery, lines: LyricLine[]): Promise<string[] | null> {
  const flow = api();
  if (!flow || !foreign(lines)) return null;
  await chineseReady();
  const choice = choiceOf(videoId);
  if (choice && choice !== 'none') {
    const own = paired(await flow.fetch(choice).catch(() => null), lines);
    if (own) return own;
  }
  // The video of a song can run a minute longer than the record its words were written down from.
  for (const asked of [query, { ...query, durationMs: 0 }]) {
    const accepted = (await flow.search(asked).catch(() => [])).filter((c) => c.accepted && c.source !== 'lrclib');
    const twin = (source: string, as: string) => accepted.filter((c) => c.source === source).slice(0, 1).map((c) => ({ ...c, source: as }));
    const all = [...twin('netease', 'amll-ncm'), ...twin('qq', 'amll-qq'), ...accepted].slice(0, 9);
    for (let i = 0; i < all.length; i += 3) {
      const some = await Promise.all(all.slice(i, i + 3).map((c) => flow.fetch(c).then((d) => paired(d, lines)).catch(() => null)));
      const hit = some.find(Boolean);
      if (hit) return hit;
    }
  }
  return null;
}
