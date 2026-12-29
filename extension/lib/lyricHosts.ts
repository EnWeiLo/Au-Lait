/**
 * Lyric providers the page can't reach itself (prompt §10.1): hosts that send
 * no CORS headers (KuGou, Genius, Apple's catalogue search), and
 * a fallback for the ones that only allow some origins (BetterLyrics allows
 * localhost but not an arbitrary production domain).
 *
 * Each host is an optional permission, granted once by the user on the
 * extension's own page (grant.html): Chrome only shows a permission prompt
 * in answer to a click inside the extension. A request to a host not on this
 * list, or not granted, is refused.
 */
export const LYRIC_ORIGINS = [
  'https://lrc.red',
  'https://lyrics-api.binimum.org',
  'https://lyrics-api.boidu.dev',
  'https://unison.boidu.dev',
  'https://lyricsplus.prjktla.my.id',
  'https://lyricsplus.atomix.one',
  'https://lyricsplus.binimum.org',
  'https://lyricsplus.prjktla.workers.dev',
  'https://lyricsplus-seven.vercel.app',
  'https://lyrics-plus-backend.vercel.app',
  'https://lrclib.net',
  'https://mobileservice.kugou.com',
  'https://lyrics.kugou.com',
  'https://genius.com',
  'https://music.apple.com',
  'https://amp-api.music.apple.com',
] as const;

const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36';
/** Au Lait's own sources (lib/flow.ts), and the headers each of them looks at. */
export const FLOW_HOSTS: Record<string, Record<string, string>> = {
  'music.163.com': { Referer: 'https://music.163.com/', Cookie: 'os=pc; appver=2.10.13' },
  'u.y.qq.com': { Cookie: 'tmeLoginType=-1;', 'User-Agent': 'okhttp/3.14.9' },
  'c.y.qq.com': { Referer: 'https://y.qq.com/' },
  'mobileservice.kugou.com': { 'User-Agent': BROWSER },
  'lyrics.kugou.com': { 'User-Agent': 'Android14-1070-11070-201-0-Lyric-wifi' },
  'lrclib.net': {},
  'amll-ttml-db.stevexmh.net': {},
};

export const patternOf = (origin: string) => `${origin}/*`;

