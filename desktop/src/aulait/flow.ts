// From 流詞 Flowrics (github.com/EnWeiLo/folia-controller, AGPL-3.0), by way of the phone app's LyricRepository.kt.
import { ipcMain } from 'electron';
import { createHash } from 'node:crypto';
import {
  decryptKrc, decryptQrc, isEmpty, isQrc, krcLanguage, krcStarts, parseKrc, parseLrc, parseQrc, parseTrack, parseTtml, parseYrc, wordByWord,
  type Doc, type Timed,
} from './formats';
import { PAIRS } from './t2s';

/**
 * Finds synced lyrics for a song: NetEase, QQ Music, Kugou and LRCLIB are
 * searched at once and every hit is scored on title, artist and length. The
 * hand-made AMLL copy of the best hit comes first, then word-by-word lyrics
 * over line-by-line ones. Run here, not in the page: these hosts want headers
 * a page may not send.
 */
export interface SongQuery { title: string; artist: string; album: string; durationMs: number }
export interface Candidate {
  source: string; id: string; title: string; artist: string; album: string; durationMs: number;
  extra: Record<string, string>; score: number; accepted: boolean;
}

const APP_UA = 'AuLait/1.0 (Windows; personal lyrics display)';
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36';
const NETEASE = { Referer: 'https://music.163.com/', 'User-Agent': BROWSER_UA, Cookie: 'os=pc; appver=2.10.13' };
const QQ = { Cookie: 'tmeLoginType=-1;', 'Content-Type': 'application/json', 'User-Agent': 'okhttp/3.14.9' };
const KUGOU_SECRET = 'LnT6xpN3khm36zse0QzvmgTZ3waWdRSA';

const BRACKETS = /\s*[(\[（【「][^)\]）】」]*[)\]）】」]/g;
const DASH_SUFFIX = /\s+[-–—]\s+.*$/;
const ARTIST_SPLIT = /\s*(?:,|，|、|;|\s+\/\s+|\s+feat\.?\s+|\s+ft\.?\s+)\s*/i;
const KANA = /[぀-ヿ]/;
const CJK = /[぀-ヿ㐀-鿿가-힯]/;
const PURE_MUSIC = /纯音乐|純音樂|此歌曲为没有填词的纯音乐/;
const VERSION_LATIN = /(?<![a-z])(live|remix|mix|acoustic|instrumental|inst|karaoke|off vocal|cover|demo|ver|version|sped up|slowed)(?![a-z])/g;
const VERSION_CJK = /伴奏|纯音乐|純音樂|现场|現場|翻唱|カラオケ|ライブ/g;

const T2S = new Map<string, string>();
for (let i = 0; i < PAIRS.length; i += 2) T2S.set(PAIRS[i]!, PAIRS[i + 1]!);
const toSimplified = (text: string) => text.replace(/[\u3400-\u9fff]/g, (c) => T2S.get(c) ?? c);

/** Letters and digits only, lower case, Simplified: for comparing names across sources. */
export const normalize = (text: string) => toSimplified(text).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const cleanTitle = (title: string) => title.replace(BRACKETS, '').replace(DASH_SUFFIX, '').trim() || title.trim();
export const primaryArtist = (artist: string) => artist.split(ARTIST_SPLIT).find((a) => a.trim())?.trim() ?? artist.trim();

// ---- asking ----

type Json = Record<string, any>;

async function http(url: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<string | null> {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}
const parsed = (body: string | null): any => {
  try {
    return body ? JSON.parse(body) : null;
  } catch {
    return null;
  }
};
const get = async (url: string, headers: Record<string, string>, timeoutMs?: number) => parsed(await http(url, { headers }, timeoutMs));
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.filter((v) => v && typeof v === 'object') : []);
const str = (value: unknown) => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '');
const q = encodeURIComponent;

// ---- scoring ----

function versionTags(title: string): Set<string> {
  const lower = title.toLowerCase();
  return new Set([...lower.matchAll(VERSION_LATIN), ...lower.matchAll(VERSION_CJK)].map((m) => m[0]));
}

/** Null when it is clearly another song. */
export function score(query: SongQuery, title: string, artists: string[], durationMs: number): { score: number; accepted: boolean } | null {
  const want = normalize(cleanTitle(query.title));
  const got = normalize(cleanTitle(title));
  const by = normalize(primaryArtist(query.artist));
  const named = !want || !got ? 0 : got === want ? 4 : (got.includes(want) || want.includes(got)) && Math.min(got.length, want.length) >= 2 ? 2 : 0;
  const met = !!by && artists.some((a) => {
    const n = normalize(a);
    return !!n && (n === by || n.includes(by) || by.includes(n));
  });
  const diff = query.durationMs > 0 && durationMs > 0 ? Math.abs(durationMs - query.durationMs) : null;
  if (diff !== null && diff > 15_000) return null;
  let total = named + (met ? 3 : 0);
  // The same before cleaning: the studio track beats "Title (Live …)".
  if (named === 4 && normalize(title) === normalize(query.title)) total += 1;
  const wanted = versionTags(query.title);
  if ([...versionTags(title)].some((v) => !wanted.has(v))) total -= 2;
  if (diff !== null) total += diff <= 2500 ? 3 : diff <= 5000 ? 1 : diff > 8000 ? -3 : 0;
  // A romanised title can't match by its text: the same artist and length will do.
  return { score: total, accepted: named === 0 ? met && diff !== null && diff <= 1500 : total >= 6 };
}

function candidate(query: SongQuery, source: string, id: string, title: string, artists: string[], album: string, durationMs: number, extra: Record<string, string> = {}): Candidate[] {
  const s = score(query, title, artists, durationMs);
  return s && id ? [{ source, id, title, artist: artists.join(' / '), album, durationMs, extra, ...s }] : [];
}

/** As the player shows it, then in Simplified, then (for a Latin title) the artist alone. */
function searchTerms(query: SongQuery, format = (t: string, a: string) => `${t} ${a}`.trim()): string[] {
  const title = cleanTitle(query.title);
  const artist = primaryArtist(query.artist);
  const original = format(title, artist);
  const terms = [original];
  if (!KANA.test(original)) terms.push(toSimplified(original));
  if (artist && !CJK.test(title)) terms.push(artist);
  return [...new Set(terms)];
}

async function untilAccepted(terms: string[], search: (term: string) => Promise<Candidate[]>): Promise<Candidate[]> {
  const all: Candidate[] = [];
  for (const term of terms) {
    const found = await search(term).catch(() => []);
    all.push(...found.filter((c) => !all.some((a) => a.id === c.id)));
    if (found.some((c) => c.accepted)) break;
  }
  return all;
}

// ---- NetEase ----

const searchNetease = (query: SongQuery) => untilAccepted(searchTerms(query), async (term) => {
  const o = await get(`https://music.163.com/api/search/get/web?s=${q(term)}&type=1&offset=0&limit=20`, NETEASE);
  return list(o?.result?.songs).flatMap((s) =>
    candidate(query, 'netease', str(s.id), str(s.name), list(s.artists).map((a) => str(a.name)), str(s.album?.name), Number(s.duration) || 0));
});

async function fetchNetease(id: string): Promise<Doc | null> {
  const o = (await get(`https://music.163.com/api/song/lyric/v1?id=${id}&cp=false&lv=0&kv=0&tv=0&rv=0&yv=0&ytv=0&yrv=0`, NETEASE))
    ?? (await get(`https://music.163.com/api/song/lyric?id=${id}&lv=-1&kv=-1&tv=-1&rv=-1`, NETEASE));
  const track = (name: string): string | null => str(o?.[name]?.lyric).trim() || null;
  const yrc = track('yrc');
  const lrc = track('lrc');
  if (yrc) return { ...parseYrc(yrc), translation: parseTrack(track('ytlrc') ?? track('tlyric')) };
  return lrc ? { ...parseLrc(lrc), translation: parseTrack(track('tlyric')) } : null;
}

// ---- QQ Music ----

async function qqRequest(method: string, module: string, param: Json): Promise<Json | null> {
  const comm = {
    ct: 11, cv: '1003006', v: '1003006', os_ver: '15', phonetype: '24122RKC7C', tmeAppID: 'qqmusiclight', nettype: 'NETWORK_WIFI',
    udid: '0', uid: '0', rom: 'Redmi/miro/miro:15/AE3A.240806.005/OS2.0.102.0.VOMCNXM:user/release-keys',
  };
  const o = parsed(await http('https://u.y.qq.com/cgi-bin/musicu.fcg', { method: 'POST', headers: QQ, body: JSON.stringify({ comm, request: { method, module, param } }) }));
  return o && o.code === 0 ? (o.request?.data ?? null) : null;
}

const searchQq = (query: SongQuery) => untilAccepted(searchTerms(query), async (term) => {
  const data = await qqRequest('DoSearchForQQMusicLite', 'music.search.SearchCgiService', {
    search_id: String(Math.floor(Math.random() * 1e14) + (Date.now() % 86_400_000)), remoteplace: 'search.android.keyboard', query: term.slice(0, 60),
    search_type: 0, num_per_page: 20, page_num: 1, highlight: 0, nqc_flag: 0, page_id: 1, grp: 1,
  });
  const songs = list(data?.body?.item_song);
  if (songs.length) return songs.flatMap((s) => {
    const artists = list(s.singer).map((a) => str(a.name));
    return candidate(query, 'qq', str(s.id), str(s.title), artists, str(s.album?.name), (Number(s.interval) || 0) * 1000, { mid: str(s.mid), singer: artists.join(', ') });
  });
  // The suggestions of QQ's own page: few, and no lengths, but it always answers.
  const web = await get(`https://c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg?format=json&key=${q(term)}`, { 'User-Agent': BROWSER_UA, Referer: 'https://y.qq.com/' });
  return list(web?.data?.song?.itemlist).filter((s) => /^\d+$/.test(str(s.id))).flatMap((s) =>
    candidate(query, 'qq', str(s.id), str(s.name), str(s.singer).split('/'), '', 0, { mid: str(s.mid), singer: str(s.singer) }));
});

async function fetchQq(c: Candidate): Promise<Doc | null> {
  const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');
  const data = await qqRequest('GetPlayLyricInfo', 'music.musichallSong.PlayLyricInfo', {
    albumName: b64(c.album), crypt: 1, ct: 19, cv: 2111, interval: Math.floor(c.durationMs / 1000), lrc_t: 0, qrc: 1, qrc_t: 0, roma: 1, roma_t: 0,
    singerName: b64(c.extra.singer ?? c.artist), songID: Number(c.id), songName: b64(c.title), trans: 1, trans_t: 0, type: 0,
  });
  const open = (field: string): string | null => {
    const hex = str(data?.[field]);
    if (hex.length < 16) return null;
    try {
      return decryptQrc(hex).trim() || null;
    } catch {
      return null;
    }
  };
  const lyric = open('lyric');
  if (!lyric) return null;
  return { ...(isQrc(lyric) ? parseQrc(lyric) : parseLrc(lyric)), translation: parseTrack(open('trans')) };
}

// ---- Kugou ----

async function kugou(url: string, params: Record<string, string>): Promise<Json | null> {
  const all = Object.entries({ appid: '3116', clientver: '11070', ...params }).sort(([a], [b]) => (a < b ? -1 : 1));
  const signature = createHash('md5').update(KUGOU_SECRET + all.map(([k, v]) => `${k}=${v}`).join('') + KUGOU_SECRET, 'utf8').digest('hex');
  const o = await get(`${url}?${all.map(([k, v]) => `${k}=${q(v)}`).join('&')}&signature=${signature}`, {
    'User-Agent': 'Android14-1070-11070-201-0-Lyric-wifi', 'KG-Rec': '1', 'KG-RC': '1', 'KG-CLIENTTIMEMS': String(Date.now()),
  });
  return o && [0, 200, undefined].includes(o.error_code) ? o : null;
}

async function searchKugou(query: SongQuery): Promise<Candidate[]> {
  const songs = await untilAccepted(searchTerms(query), async (term) => {
    const o = await get(`https://mobileservice.kugou.com/api/v3/search/song?format=json&page=1&pagesize=20&keyword=${q(term)}`, { 'User-Agent': BROWSER_UA });
    return list(o?.data?.info).flatMap((s) =>
      candidate(query, 'kugou', str(s.hash), str(s.songname), str(s.singername).split('、'), str(s.album_name), (Number(s.duration) || 0) * 1000, {
        hash: str(s.hash), audio: str(s.album_audio_id), keyword: `${str(s.singername)} - ${str(s.songname)}`,
      }));
  });
  if (songs.some((s) => s.accepted)) return songs;
  const title = cleanTitle(query.title);
  const artist = primaryArtist(query.artist);
  const terms = searchTerms(query, (t, a) => (a ? `${a} - ${t}` : t)).filter((t) => t.includes(title) || t.includes(toSimplified(title)));
  return songs.concat(await untilAccepted(terms, async (keyword) => {
    const o = await kugou('https://lyrics.kugou.com/v1/search', { album_audio_id: '', duration: String(query.durationMs), hash: '', keyword, lrctxt: '1', man: 'no' });
    return list(o?.candidates).flatMap((c) => {
      const length = Number(c.duration) || 0;
      return candidate(query, 'kugou', str(c.id), str(c.song) || title, [str(c.singer) || artist], '', length > 0 && length < 10_000 ? length * 1000 : length, { accesskey: str(c.accesskey) });
    });
  }));
}

async function fetchKugou(c: Candidate): Promise<Doc | null> {
  let id = c.id;
  let key = c.extra.accesskey;
  if (!key) {
    if (!c.extra.hash) return null;
    const found = list((await kugou('https://lyrics.kugou.com/v1/search', {
      album_audio_id: c.extra.audio ?? '', duration: String(c.durationMs), hash: c.extra.hash, keyword: c.extra.keyword ?? '', lrctxt: '1', man: 'no',
    }))?.candidates)[0];
    if (!found) return null;
    id = str(found.id);
    key = str(found.accesskey);
  }
  const o = await kugou('https://lyrics.kugou.com/download', { accesskey: key, charset: 'utf8', client: 'mobi', fmt: 'krc', id, ver: '1' });
  const content = str(o?.content);
  if (!content) return null;
  if (o!.contenttype === 2) return parseLrc(Buffer.from(content, 'base64').toString('utf8'));
  const krc = decryptKrc(content);
  const doc = parseKrc(krc);
  const tag = krcLanguage(krc);
  const starts = krcStarts(krc);
  const translation: Timed[] = [];
  for (const item of list(tag ? parsed(Buffer.from(tag, 'base64').toString('utf8'))?.content : null)) {
    if (item.type !== 1 || !Array.isArray(item.lyricContent)) continue;
    (item.lyricContent as unknown[]).slice(0, starts.length).forEach((row, i) => {
      const text = Array.isArray(row) ? str(row[0]) : '';
      if (text.trim()) translation.push({ startMs: starts[i]!, text });
    });
  }
  return { ...doc, translation };
}

// ---- LRCLIB, AMLL ----

async function searchLrclib(query: SongQuery): Promise<Candidate[]> {
  const title = cleanTitle(query.title);
  const artist = primaryArtist(query.artist);
  const out: Candidate[] = [];
  const collect = async (params: string) => {
    for (const s of list(await get(`https://lrclib.net/api/search?${params}`, { 'User-Agent': APP_UA }))) {
      if (!str(s.syncedLyrics) || out.some((c) => c.id === str(s.id))) continue;
      out.push(...candidate(query, 'lrclib', str(s.id), str(s.trackName), [str(s.artistName)], str(s.albumName), Math.round((Number(s.duration) || 0) * 1000), { synced: str(s.syncedLyrics) }));
    }
  };
  await collect(`track_name=${q(title)}${artist ? `&artist_name=${q(artist)}` : ''}`);
  if (!out.some((c) => c.accepted)) await collect(`q=${q(`${title} ${artist}`.trim())}`);
  return out;
}

async function fetchAmll(platform: string, id: string): Promise<Doc | null> {
  const body = await http(`https://amll-ttml-db.stevexmh.net/${platform}/${q(id)}?format=ttml`, { headers: { 'User-Agent': APP_UA } }, 6000);
  return body?.includes('<tt') ? parseTtml(body) : null;
}

// ---- all together ----

const docs = new Map<string, Promise<Doc | null>>();

/** One candidate's lyrics; asked for once. */
export function fetchDoc(c: Candidate): Promise<Doc | null> {
  const key = `${c.source}:${c.id}`;
  const have = docs.get(key);
  if (have) return have;
  const job = (async () => {
    const doc =
      c.source === 'netease' ? await fetchNetease(c.id)
      : c.source === 'qq' ? await fetchQq(c)
      : c.source === 'kugou' ? await fetchKugou(c)
      : c.source === 'lrclib' ? (c.extra.synced ? parseLrc(c.extra.synced) : null)
      : c.source === 'amll-ncm' ? await fetchAmll('ncm', c.id)
      : c.source === 'amll-qq' ? await fetchAmll('qq', c.id)
      : null;
    return !doc || isEmpty(doc) || doc.lines.every((l) => PURE_MUSIC.test(l.text)) ? null : doc;
  })().catch(() => null);
  docs.set(key, job);
  if (docs.size > 60) docs.delete(docs.keys().next().value!);
  // A miss may have been the network's.
  void job.then((doc) => { if (!doc) docs.delete(key); });
  return job;
}

const searches = new Map<string, Promise<Candidate[]>>();

export function searchAll(query: SongQuery): Promise<Candidate[]> {
  if (!query.title.trim()) return Promise.resolve([]);
  const key = `${query.title}|${query.artist}|${Math.floor(query.durationMs / 1000)}`;
  const have = searches.get(key);
  if (have) return have;
  const job = (async () => {
    const all = (await Promise.all([searchNetease(query), searchQq(query), searchKugou(query), searchLrclib(query)].map((p) => p.catch(() => [])))).flat();
    const order = CJK.test(query.title + query.artist) ? ['netease', 'qq', 'kugou', 'lrclib'] : ['lrclib', 'netease', 'qq', 'kugou'];
    return all.sort((a, b) => Number(b.accepted) - Number(a.accepted) || b.score - a.score || order.indexOf(a.source) - order.indexOf(b.source));
  })();
  searches.set(key, job);
  if (searches.size > 60) searches.delete(searches.keys().next().value!);
  void job.then((found) => { if (!found.length) searches.delete(key); });
  return job;
}

/** The hand-made AMLL copies of these hits, which nearly always carry a translation. */
export function twins(accepted: Candidate[]): Candidate[] {
  const of = (source: string, as: string) => accepted.filter((c) => c.source === source).slice(0, 1).map((c) => ({ ...c, source: as }));
  return [...of('netease', 'amll-ncm'), ...of('qq', 'amll-qq')];
}

export async function findBest(query: SongQuery): Promise<{ candidate: Candidate; doc: Doc } | null> {
  const accepted = (await searchAll(query)).filter((c) => c.accepted);
  for (const [i, doc] of (await Promise.all(twins(accepted).map(fetchDoc))).entries()) if (doc) return { candidate: twins(accepted)[i]!, doc };
  let fallback: { candidate: Candidate; doc: Doc } | null = null;
  let tried = 0;
  for (const c of accepted) {
    if (tried >= 6) break;
    if (fallback && c.source === 'lrclib') continue;
    tried++;
    const doc = await fetchDoc(c);
    if (!doc) continue;
    if (wordByWord(doc)) return { candidate: c, doc };
    fallback ??= { candidate: c, doc };
  }
  return fallback;
}

const asQuery = (v: any): SongQuery => ({ title: str(v?.title).slice(0, 300), artist: str(v?.artist).slice(0, 300), album: str(v?.album).slice(0, 300), durationMs: Number(v?.durationMs) || 0 });
const asCandidate = (v: any): Candidate | null =>
  v && typeof v === 'object' && str(v.source) && str(v.id) ? { ...asQuery(v), source: str(v.source), id: str(v.id), extra: v.extra && typeof v.extra === 'object' ? v.extra : {}, score: 0, accepted: true } : null;

export function serveFlow(fromPage: (event: Electron.IpcMainInvokeEvent) => boolean): void {
  ipcMain.handle('aulait-lyrics:find', (event, query: unknown) => (fromPage(event) ? findBest(asQuery(query)) : null));
  ipcMain.handle('aulait-lyrics:search', (event, query: unknown) => (fromPage(event) ? searchAll(asQuery(query)) : []));
  ipcMain.handle('aulait-lyrics:fetch', (event, c: unknown) => {
    const candidate = asCandidate(c);
    return fromPage(event) && candidate ? fetchDoc(candidate) : null;
  });
}
