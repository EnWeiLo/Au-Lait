import type { Track } from '@/data/music/types';
import { artistSet, isSameRecording } from '@/playback/queue/builder';

/**
 * Whether two rows are one recording, for titles the way Chinese, Japanese and
 * Korean labels write them (the phone's SongRepeats.kt). A catalogue row called
 * 晴天 and the label's 周杰倫 Jay Chou【晴天 Sunny Day】Official MV share neither a
 * title nor always an artist, so shuffled they could play back to back.
 * Anything that makes it another performance (live, remix, cover…) keeps it apart.
 */
const isCjk = (c: string) => /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3\uf900-\ufaff]/.test(c);
const cjkOf = (t: string) => [...t].filter(isCjk).join('');
const VARIANTS: [string, RegExp][] = [
  ['live', /\blive\b|現場|现场|演唱會|演唱会|音樂會|音乐会|ライブ|라이브/],
  ['remix', /\b(?:re)?mix(?:ed)?\b|\bdj\b|\bedit\b|混音|リミックス/],
  ['instrumental', /\binst(?:rumental|\.)|\bkaraoke\b|\boff vocal\b|伴奏|卡拉ok|純音樂|纯音乐|カラオケ/],
  ['cover', /\bcover(?:ed)?\b|翻唱|歌ってみた|커버/],
  ['acoustic', /\bacoustic\b|\bunplugged\b|不插電|不插电|木吉他版/],
  ['piano', /\bpiano\b|鋼琴|钢琴|ピアノ/],
  ['demo', /\bdemo\b/],
  ['speed', /\bsped up\b|\bslowed\b|\bnightcore\b|加速版|降速版|倍速/],
  ['short', /\btv size\b|\bteaser\b|\btrailer\b|預告|预告|片段/],
  ['other', /合唱版|對唱版|对唱版|女聲版|女声版|男聲版|男声版|國語版|国语版|粵語版|粤语版|台語版|日文版|英文版|韓文版|重製版|重制版/],
];
const PACKAGING = /\bofficial\b|\bmusic\b(?=\s*videos?\b)|\bm\s*\/\s*v\b|\bmv\b|\bvideos?\b|\blyrics?\b|\blyrical\b|\baudio\b|\bvisuali[sz]er\b|\bfull version\b|\b(?:hd|4k|1080p|60fps|hq)\b|\bcolor coded\b|官方版?|完整版|高畫質|高画质|高清|正式版|動態歌詞版?|动态歌词版?|歌詞版?|歌词版?|字幕版?|音檔|音频|音源|首播|原版|公式|뮤직비디오/g;
const PROMO = /(?:電影|电影|電視劇|电视剧|戲劇|戏剧|影集|韓劇|韩剧|動畫|动画|遊戲|游戏)\s*[「『《〈【][^」』》〉】]*[」』》〉】]\s*(?:主題曲|主题曲|片頭曲|片头曲|片尾曲|插曲)?|[「『《〈【][^」』》〉】]*[」』》〉】]\s*(?:主題曲|主题曲|片頭曲|片头曲|片尾曲|插曲)/g;
// 合作演出： is what YouTube makes of "feat." for a listener in Taiwan.
const GUESTS = /[(\[]\s*(?:(?:feat|ft|with)\b|合作演出)[^)\]]*[)\]]/g;
const FEATURING = new RegExp(`${GUESTS.source}|\\b(?:feat|ft)\\b\\.?.*$|合作演出\\s*:.*$`, 'g');
const BILLING = /\b(?:feat|ft|with)\b\.?|合作演出/g;
const GUEST_BREAK = /[,&;:()[\]、和與]|\band\b/;
/** Where a recording was made or first came out says nothing of which song it is. */
const ORIGIN = /[(\[]\s*(?:studio (?:recording|version)|(?:album|single|original) version|from)\b[^)\]]*[)\]]/g;
const QUOTED = /[【《〈「『\[(]([^】》〉」』\])]*)[】》〉」』\])]/g;
const DASH = /\s+[-–—―]\s+|\s*[–—―]\s*|(?<=[\u3040-\u9fff])\s*-\s*|\s*-\s*(?=[\u3040-\u9fff])/g;
const OTHER = /[^\p{L}\p{N}]+/gu;

const fold = (raw: string) => raw.normalize('NFKC').toLowerCase();
const latinOf = (t: string) => [...t].map((c) => (isCjk(c) ? ' ' : c)).join('').replace(OTHER, ' ').trim();
const wordOf = (name: string) => new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu');
const allCjk = (t: string) => [...t].every(isCjk);
const mentions = (title: string, name: string) => (allCjk(name) ? title.includes(name) : wordOf(name).test(title));
const unpack = (t: string) => t.split(' | ')[0]!.replace(PACKAGING, ' ').replace(/\s+/g, ' ').trim();
const credit = (t: Track) => t.artists.map((a) => a.name).join(', ');

function names(line: string): Set<string> {
  const out = new Set<string>();
  for (const name of artistSet(fold(line))) for (const n of [name, cjkOf(name), latinOf(name)]) if (n.trim()) out.add(n);
  return out;
}

function withoutNames(text: string, of: Set<string>): string {
  let left = text;
  for (const name of [...of].filter((n) => n.length >= 2).sort((a, b) => b.length - a.length)) left = allCjk(name) ? left.replaceAll(name, ' ') : left.replace(wordOf(name), ' ');
  return left.replace(DASH, ' ').replace(OTHER, ' ').trim();
}

export function identity(track: Track, other?: Track) {
  const by = names(credit(track));
  if (other) for (const n of names(credit(other))) by.add(n);
  const raw = fold(track.title);
  // A guest called DJ someone does not make it a remix.
  const billed = raw.replace(GUESTS, ' ');
  const variants = VARIANTS.filter(([, r]) => r.test(billed)).map(([v]) => v).join();
  let text = raw.replace(ORIGIN, ' ').replace(FEATURING, ' ').replace(PROMO, ' ');
  // 【晴天】 in the middle of a credit is the title; 【官方MV】 is packaging.
  const quoted = [...text.matchAll(QUOTED)].map((m) => unpack(m[1]!)).filter(Boolean);
  const outside = withoutNames(unpack(text.replace(QUOTED, ' ')), by);
  text = !outside && quoted.length ? quoted[0]! : unpack(text.replace(QUOTED, ' $1 '));
  const halves = text.split(DASH).map((h) => h.trim()).filter(Boolean);
  if (halves.length >= 2) {
    const kept = halves.filter((h) => ![...by].some((n) => n.length >= 2 && mentions(h, n)));
    if (kept.length && kept.length < halves.length) text = kept.join(' ');
  }
  const bare = withoutNames(text, by) || text;
  return { cjk: cjkOf(bare), latin: latinOf(bare), variants };
}

function sameSong(a: ReturnType<typeof identity>, b: ReturnType<typeof identity>): boolean {
  if ((!a.cjk && !a.latin) || (!b.cjk && !b.latin) || a.variants !== b.variants) return false;
  // 愛 Story and 愛 Forever are two songs; 晴天 and 晴天 Sunny Day are one.
  if (a.cjk && b.cjk) return a.cjk === b.cjk && (!a.latin || !b.latin || a.latin === b.latin);
  return !!a.latin && a.latin === b.latin;
}

/** Who the title says it features. */
const guests = (t: Track) =>
  [...fold(t.title).matchAll(FEATURING)].flatMap((m) => m[0].replace(BILLING, ' ').split(GUEST_BREAK)).map((n) => n.replace(OTHER, ' ').trim()).filter((n) => n.length >= 2);

/** One credit all in Chinese, Japanese or Korean and the other with none of it: nothing in them can be compared. */
function scriptsApart(a: string, b: string): boolean {
  const only = (cjk: boolean, t: string) => { const l = [...t].filter((c) => /\p{L}/u.test(c)); return l.length > 0 && l.every((c) => isCjk(c) === cjk); };
  return (only(true, a) && only(false, b)) || (only(false, a) && only(true, b));
}

function artistsMeet(a: Track, b: Track): boolean {
  // YouTube writes one artist's name in the listener's language on one row and
  // not on the next (嘻哈鬥牛梗, Pitbull); the channel and the guests don't change.
  if (a.artists.some((x) => x.id && b.artists.some((y) => y.id === x.id))) return true;
  if (scriptsApart(credit(a), credit(b)) && a.durationSec && b.durationSec && Math.abs(a.durationSec - b.durationSec) <= 3) return true;
  const left = new Set([...names(credit(a)), ...guests(a)]);
  const right = new Set([...names(credit(b)), ...guests(b)]);
  if (!left.size || !right.size || [...left].some((n) => right.has(n))) return true;
  // An upload's artist is often the label's channel, with the singer in the title.
  return [...left].some((n) => n.length >= 2 && mentions(fold(b.title), n)) || [...right].some((n) => n.length >= 2 && mentions(fold(a.title), n));
}

export function sameTrack(a: Track, b: Track): boolean {
  if (a.videoId === b.videoId) return true;
  if (!isSameRecording(a, b) && !(sameSong(identity(a, b), identity(b, a)) && artistsMeet(a, b))) return false;
  // A video runs long for its story. Two plain tracks this far apart only share a name.
  if (a.video || b.video) return true;
  return !a.durationSec || !b.durationSec || Math.abs(a.durationSec - b.durationSec) <= 15;
}

function keys(track: Track): Set<string> {
  const id = identity(track);
  const raw = fold(track.title);
  const out = new Set([id.cjk, id.latin]);
  for (const part of [...[...raw.matchAll(QUOTED)].map((m) => m[1]!), ...raw.replace(QUOTED, ' ').split(DASH)]) {
    const text = unpack(part);
    out.add(cjkOf(text)).add(latinOf(text));
  }
  out.delete('');
  return out;
}

/** Which of [tracks] to pass over; the catalogue's track is kept over its video, and [anchor], the one picked, always stands. */
export function repeats(tracks: Track[], anchor = -1): Set<number> {
  const out = new Set<number>();
  const buckets = new Map<string, number[]>();
  const all = tracks.map((_, i) => i);
  const order = [...all.filter((i) => i === anchor), ...all.filter((i) => i !== anchor && !tracks[i]!.video), ...all.filter((i) => i !== anchor && tracks[i]!.video)];
  for (const i of order) {
    const own = [...keys(tracks[i]!)];
    if (own.some((k) => buckets.get(k)?.some((j) => sameTrack(tracks[j]!, tracks[i]!)))) out.add(i);
    else for (const k of own) buckets.set(k, [...(buckets.get(k) ?? []), i]);
  }
  return out;
}
