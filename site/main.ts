import { drawCard, sizeOf } from '@/aulait/Card';
import { LINES, type GlyphName } from '@/aulait/Glyph';
import { drawPage, loadFaces } from '@/aulait/Magazine';
import { drawOpening } from '@/aulait/Opening';
import { chorusOf, hash, Setter, type Page } from '@/aulait/setter';
import { toneOf } from '@/aulait/tone';
import { line, type LyricLine } from '@/lyrics/model';

/**
 * Au Lait's introduction. What moves here is the player's own: its opening, the
 * way it sets a line, the cards it draws. The songs and their covers are made
 * up for this page.
 */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends Element>(q: string, of: ParentNode = document) => of.querySelector<T>(q)!;

// ---- Four songs there are not ----
interface Song { title: string; artist: string; cover: string; lines: LyricLine[]; length: number }
const song = (title: string, artist: string, cover: string, words: [string, number][]): Song => {
  let at = 0;
  const lines = words.map(([text, seconds]) => { const l = line(at, text); at += seconds * 1000; return l; });
  return { title, artist, cover: `covers/${cover}.jpg`, lines, length: at };
};
const SONGS = [
  song('路燈都睡了', '夜間部', 'night', [
    ['城市慢慢收起聲音', 3.4], ['最後的窗也暗了', 3.4], ['我把耳機戴好', 2.8], ['夜才剛剛開始', 3.2],
    ['路燈都睡了', 3.6], ['只剩月亮還在值班', 3.4], ['你的名字在玻璃上起霧', 3.8], ['寫了又擦', 2.6],
    ['我們走慢一點', 3.2], ['路燈都睡了', 4],
  ]),
  song('慢慢退潮', '小島廣播', 'tide', [
    ['海把昨天還給沙灘', 3.4], ['腳印只留到傍晚', 3.2], ['慢慢退潮', 3.4], ['風替我說了再見', 3.2], ['你就當作是浪聲', 3.4], ['慢慢退潮', 3.8],
  ]),
  song('窗邊的三點半', '下午茶樂隊', 'window', [
    ['陽光走到第三塊地磚', 3.4], ['貓比我更早知道', 3], ['今天不趕時間', 3.2], ['也算一種練習', 3.2], ['影子慢慢伸了懶腰', 3.4], ['今天不趕時間', 3.6],
  ]),
  song('Sugar, No Rush', 'Oat & Friends', 'sugar', [
    ['Stir it slowly', 3], ['let the morning find its color', 3.4], ['Sugar, no rush', 3.4], ['the kettle keeps our time', 3.2], ['half awake is still awake', 3.4], ['Sugar, no rush', 3.6],
  ]),
] as const;

const covers = SONGS.map((s) => { const i = new Image(); i.src = s.cover; return i; });
const toneOfCover = (image: HTMLImageElement) => {
  const c = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }).getContext('2d', { willReadFrequently: true })!;
  c.drawImage(image, 0, 0, 48, 48);
  return toneOf(c.getImageData(0, 0, 48, 48).data, 48, 48);
};

// ---- One clock, asleep for whatever is out of sight ----
type Tick = (now: number) => void;
const seen = new Map<Element, { tick: Tick; on: boolean }>();
const eye = new IntersectionObserver((all) => { for (const e of all) { const s = seen.get(e.target); if (s) s.on = e.isIntersecting; } });
const whileSeen = (el: Element, tick: Tick) => { seen.set(el, { tick, on: false }); eye.observe(el); };
const beat = (now: number) => { for (const s of seen.values()) if (s.on) s.tick(now); requestAnimationFrame(beat); };

/** Sizes a canvas to where it stands; its context, in the page's own pixels, or null while it has no room. */
function fit(el: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  const k = Math.min(window.devicePixelRatio || 1, 2.5);
  const [W, H] = [Math.round(w * k), Math.round(h * k)];
  if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
  const c = el.getContext('2d')!;
  c.setTransform(k, 0, 0, k, 0, 0);
  return c;
}

// ---- The cover ----
function opening(): void {
  const el = $<HTMLCanvasElement>('#opening');
  // Where the mark is drawn, filled and named, and has not yet gone to its place.
  const HELD = 1.19;
  let from = 0;
  let size = '';
  whileSeen(el, (now) => {
    from ||= now + 350;
    const t = calm ? HELD : Math.min(HELD, Math.max(0, (now - from) / 1000) * 0.72);
    const [w, h] = [el.clientWidth, el.clientHeight];
    if (t === HELD && size === `${w} ${h}`) return;
    drawOpening(fit(el, w, h), w, h, t, null);
    if (t === HELD) { size = `${w} ${h}`; document.body.classList.add('open'); }
  });
}

// ---- Words, set as the player sets them ----
interface Playing { of: Song; ms: number }
const playing = new Map<Song, number>();
/** Where [s] has got to: every picture of it on the page is at the same moment. */
const at = (s: Song, now: number): Playing => {
  if (!playing.has(s)) playing.set(s, now);
  return { of: s, ms: calm ? 1500 : (now - playing.get(s)!) % s.length };
};

function magazine(el: HTMLCanvasElement, s: Song, grand: boolean, size: () => [number, number], tick = whileSeen): void {
  const chorus = chorusOf(s.lines);
  const pages = new Map<string, Page>();
  let drawn = '';
  tick(el, (now) => {
    const [w, h] = size();
    if (w < 40 || h < 40) return;
    const { ms } = at(s, now);
    const i = s.lines.findLastIndex((l) => l.timeMs <= ms);
    const key = `${i} ${w} ${h}`;
    let page = pages.get(key);
    if (!page) {
      if (pages.size > 40) pages.clear();
      pages.set(key, (page = new Setter({ w, h, song: hash(s.title), grand }).set(s.lines[i]!, i, chorus.has(i))));
    }
    const length = (s.lines[i + 1]?.timeMs ?? s.length) - s.lines[i]!.timeMs;
    const since = calm ? 5000 : ms - s.lines[i]!.timeMs;
    if (drawn === key && since < length - 440) return;
    const c = fit(el, w, h);
    c.clearRect(0, 0, w, h);
    c.translate(0, ((h - page.box.top - page.box.bottom) / 2) * 0.72);
    drawn = drawPage(c, page, null, since, ms, calm ? Infinity : length) ? key : '';
  });
}

// ---- Three screens ----
const glyph = (name: GlyphName, px: number) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true"><path d="${LINES[name]}"/></svg>`;
type Device = { ratio: number; round: number; song: Song; wide: number; tall: number; lay: (u: number) => string };
const px = (n: number) => `${n.toFixed(1)}px`;
const place = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k}:${px(v)}`).join(';');
const name = (s: Song, big: number, small: number, where: string) => `<div class="name" style="${where}"><b style="font-size:${px(big)};line-height:1.4">${s.title}</b><span style="font-size:${px(small)};line-height:1.5">${s.artist}</span></div>`;
const keys = (u: number, where: string) => `<div class="keys" style="${where}">${glyph('shuffle', 20 * u)}${glyph('previous', 27 * u)}<span class="big" style="width:${px(62 * u)};height:${px(62 * u)}">${glyph('pause', 28 * u)}</span>${glyph('next', 27 * u)}${glyph('repeat', 20 * u)}</div>`;
const tools = (u: number, where: string) => `<div class="keys" style="${where}">${(['video', 'lyrics', 'queue', 'swap', 'card', 'moon'] as const).map((g) => glyph(g, 20 * u)).join('')}</div>`;
const time = () => new Intl.DateTimeFormat('zh-TW', { month: 'long', day: 'numeric', weekday: 'long' }).format() + '　' + new Date().toTimeString().slice(0, 5);

const DEVICES: Device[] = [
  // Somebody there: the cover small beside the name, and everything to press.
  { ratio: 9 / 20, round: 34, song: SONGS[1], wide: 390, tall: 867, lay: (u) => `<img src="${SONGS[1].cover}" alt="" style="${place({ left: 26 * u, top: 58 * u, width: 64 * u, height: 64 * u })}">${name(SONGS[1], 21 * u, 13.5 * u, place({ left: 106 * u, top: 62 * u }))}
    <canvas style="${place({ left: 0, top: 150 * u, width: 390 * u, height: 480 * u })}"></canvas>
    <div class="bar" style="${place({ left: 28 * u, right: 28 * u, bottom: 190 * u })}"><i></i></div>${keys(u, place({ left: 34 * u, right: 34 * u, bottom: 104 * u }))}${tools(u, place({ left: 34 * u, right: 34 * u, bottom: 48 * u }))}` },
  // Left alone: the words have all of it.
  { ratio: 4 / 3, round: 26, song: SONGS[2], wide: 1024, tall: 768, lay: (u) => `<canvas style="${place({ left: 0, top: 14 * u, width: 1024 * u, height: 640 * u })}"></canvas>
    <img src="${SONGS[2].cover}" alt="" style="opacity:.62;${place({ left: 58 * u, bottom: 30 * u, width: 66 * u, height: 66 * u })}">${name(SONGS[2], 21 * u, 14 * u, `opacity:.55;${place({ left: 142 * u, bottom: 36 * u })}`)}<div class="clock" style="font-size:${px(19 * u)};${place({ right: 58 * u, bottom: 48 * u })}">${time()}</div>` },
  // A column with the cover, the words at its side.
  { ratio: 16 / 10, round: 10, song: SONGS[3], wide: 1440, tall: 900, lay: (u) => `<img src="${SONGS[3].cover}" alt="" style="${place({ left: 79 * u, top: 81 * u, width: 475 * u, height: 475 * u })}">${name(SONGS[3], 25 * u, 16 * u, place({ left: 79 * u, top: 572 * u }))}
    <div class="bar" style="${place({ left: 79 * u, top: 656 * u, width: 475 * u })}"><i></i></div>${keys(u, place({ left: 137 * u, top: 698 * u, width: 360 * u }))}${tools(u, place({ left: 300 * u, top: 786 * u, width: 254 * u }))}<div class="keys" style="${place({ left: 90 * u, top: 786 * u })}">${glyph('volume', 20 * u)}</div><div class="bar" style="opacity:.7;${place({ left: 124 * u, top: 796 * u, width: 150 * u })}"><i style="transform:scaleX(.7)" data-set></i></div>
    <canvas style="${place({ left: 597 * u, top: 52 * u, width: 795 * u, height: 796 * u })}"></canvas>` },
];

function screens(): void {
  const hold = $<HTMLElement>('#screens .hold');
  const room = $<HTMLElement>('.shows');
  const tabs = [...document.querySelectorAll<HTMLElement>('.which li')];
  const outer = $<HTMLElement>('#screens');
  const shows = DEVICES.map((d) => {
    const el = document.createElement('div');
    el.className = 'show';
    room.append(el);
    return { d, el, w: 0, tick: [] as Tick[] };
  });
  const lay = () => {
    for (const show of shows) {
      const { d, el } = show;
      const w = Math.min(room.clientWidth * 0.88, room.clientHeight * 0.86 * d.ratio, d.wide * 1.1);
      if (Math.abs(w - show.w) < 1) continue;
      show.w = w;
      const u = w / d.wide;
      el.style.cssText = `width:${px(w)};height:${px(w / d.ratio)};border-radius:${px(d.round * u)}`;
      // Laid out as large as the real one, and the whole of it made to fit: no letter comes out bigger than its place.
      el.firstElementChild ?? el.append(document.createElement('div'));
      const page = el.firstElementChild as HTMLElement;
      page.style.cssText = `width:${px(d.wide)};height:${px(d.wide / d.ratio)};transform:scale(${u.toFixed(5)})`;
      if (page.childElementCount) continue;
      page.innerHTML = d.lay(1);
      const canvas = $<HTMLCanvasElement>('canvas', el);
      const size: [number, number] = [parseFloat(canvas.style.width), parseFloat(canvas.style.height)];
      show.tick = [];
      magazine(canvas, d.song, d.ratio === 4 / 3, () => size, (_, t) => show.tick.push(t));
    }
  };
  new ResizeObserver(lay).observe(room);
  const ease = (x: number) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
  whileSeen(hold, (now) => {
    const far = Math.min(1, Math.max(0, -outer.getBoundingClientRect().top / (outer.offsetHeight - innerHeight)));
    // Each has the page to itself for a while, and gives way to the next.
    const p = far * 3;
    shows.forEach((show, i) => {
      const come = i === 0 ? 1 : ease((p - i + 0.16) / 0.32);
      const go = i === 2 ? 0 : ease((p - i - 0.84) / 0.32);
      const shown = Math.max(0, come * 2 - 1) * Math.max(0, 1 - go * 2);
      show.el.style.opacity = String(shown);
      show.el.style.visibility = shown ? 'visible' : 'hidden';
      show.el.style.transform = calm ? '' : `translateY(${((1 - come) * 46 - go * 46).toFixed(1)}px)`;
      if (!shown) return;
      for (const t of show.tick) t(now);
      const bar = show.el.querySelector<HTMLElement>('.bar i:not([data-set])');
      if (bar) bar.style.transform = `scaleX(${(0.32 + (at(show.d.song, now).ms / show.d.song.length) * 0.2).toFixed(4)})`;
    });
    const here = Math.min(2, Math.floor(p));
    tabs.forEach((t, i) => t.toggleAttribute('data-on', i === here));
  });
}

// ---- Cards ----
type CardShape = 'desk' | 'story';
interface Shown { song: number; line: number; count: number; shape: CardShape; paper: 'fade' | 'black' | 'sleeve' | 'cover'; film?: boolean }
const CARDS: Shown[][] = [
  [{ song: 0, line: 4, count: 1, shape: 'desk', paper: 'fade' }, { song: 3, line: 5, count: 1, shape: 'desk', paper: 'sleeve' }],
  [{ song: 1, line: 0, count: 1, shape: 'story', paper: 'fade', film: true }],
  [{ song: 2, line: 0, count: 3, shape: 'story', paper: 'cover' }],
];

function cards(): void {
  const host = $<HTMLElement>('.cards');
  for (const group of CARDS) {
    const into = group.length > 1 ? host.appendChild(document.createElement('div')) : host;
    for (const spec of group) {
      const s = SONGS[spec.song]!;
      const image = covers[spec.song]!;
      const box = document.createElement('div');
      box.className = `card ${spec.shape}`;
      const canvas = document.createElement('canvas');
      const words = s.lines.slice(spec.line, spec.line + spec.count);
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `歌詞卡片：${words.map((l) => l.text).join('，')}`);
      const [w, h] = spec.shape === 'story' ? sizeOf('story') : [1920, 1080];
      if (spec.film) box.append(tide(image, w / h));
      box.append(canvas);
      into.append(box);
      const draw = () => {
        const k = Math.min(1, (box.clientWidth * Math.min(devicePixelRatio, 2.5)) / w);
        if (!k || canvas.width === Math.round(w * k)) return;
        canvas.width = Math.round(w * k);
        canvas.height = Math.round(h * k);
        drawCard(canvas.getContext('2d')!, { lines: words, index: spec.line, id: s.title, title: s.title, artist: s.artist }, spec.shape, spec.paper, toneOfCover(image), image, spec.film ? { tall: false } : null, true);
      };
      new ResizeObserver(draw).observe(box);
    }
  }
}

/** The cover that moves: the sea in it goes on coming in. */
function tide(image: HTMLImageElement, ratio: number): HTMLCanvasElement {
  const el = Object.assign(document.createElement('canvas'), { className: 'film' });
  el.width = el.height = 640;
  const c = el.getContext('2d')!;
  el.style.aspectRatio = '1';
  el.style.height = `${ratio * 100}%`;
  let last = 0;
  whileSeen(el, (now) => {
    if (last && (calm || now - last < 33)) return;
    last = now;
    const t = now / 1000;
    c.drawImage(image, 0, 0, 640, 640);
    // Rows of water, each a little out of its place; the sand at the foot stays where it is.
    for (let y = 0; y < 500; y += 2) {
      const calmer = 1 - Math.max(0, (y - 400) / 100);
      const push = (Math.sin(y / 23 + t * 1.1) * 5 + Math.sin(y / 9 - t * 1.7) * 1.8) * calmer;
      const lift = Math.sin(y / 41 + t * 0.8) * 4 * calmer;
      c.drawImage(image, 0, Math.max(0, ((y + lift) / 640) * 1000), 1000, 3.2, push - 8, y, 656, 2.2);
    }
  });
  return el;
}

// ---- To take away ----
const REPOS = ['Au-Lait', 'BitChord'].map((name) => `https://raw.githubusercontent.com/EnWeiLo/${name}`);
interface Phone { version: string; apks: Record<string, { file: string; size: number }> }
interface Desk { version: string; name: string; size: number; sha256: string; parts: string[] }
/** The newest there is on [branch], and where its files are; by the repository's name, or the one it had. */
async function newest<T>(branch: string): Promise<(T & { at: string }) | null> {
  for (const repo of REPOS) {
    const found = await fetch(`${repo}/${branch}/update.json`, { cache: 'no-cache' }).then((r) => (r.ok ? (r.json() as Promise<T>) : null)).catch(() => null);
    if (found) return { ...found, at: `${repo}/${branch}` };
  }
  return null;
}
const mb = (bytes: number) => `${Math.round(bytes / 1e6)} MB`;

async function downloads(): Promise<void> {
  const [phone, desk] = await Promise.all([newest<Phone>('olei-update'), newest<Desk>('olei-pc-update')]);
  const apk = phone?.apks['arm64-v8a'];
  if (phone && apk) {
    const a = $<HTMLAnchorElement>('#apk');
    a.href = `${phone.at}/${apk.file}`;
    $('em', a).textContent = `${phone.version}・${mb(apk.size)}`;
  }
  const button = $<HTMLButtonElement>('#exe');
  const note = $('em', button);
  if (!desk) { button.onclick = () => { location.href = 'https://github.com/EnWeiLo/BitChord/tree/olei-pc-update'; }; return; }
  const idle = `${desk.version}・${mb(desk.size)}`;
  note.textContent = idle;
  // It is kept in parts, as the app updates itself with; put together here, and checked, before it is handed over.
  button.onclick = async () => {
    button.disabled = true;
    try {
      const all: Uint8Array<ArrayBuffer>[] = [];
      let have = 0;
      for (const part of desk.parts) {
        const r = await fetch(`${desk.at}/${part}`);
        if (!r.ok || !r.body) throw new Error(String(r.status));
        for (let reader = r.body.getReader(); ;) {
          const { done, value } = await reader.read();
          if (done) break;
          all.push(value as Uint8Array<ArrayBuffer>);
          have += value.length;
          note.textContent = `${Math.floor((have / desk.size) * 100)}%`;
        }
      }
      const whole = new Blob(all, { type: 'application/octet-stream' });
      const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await whole.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('');
      if (sum !== desk.sha256) throw new Error('sum');
      const url = URL.createObjectURL(whole);
      Object.assign(document.createElement('a'), { href: url, download: 'Au Lait 安裝檔.exe' }).click();
      setTimeout(() => URL.revokeObjectURL(url), 120_000);
      note.textContent = '下載好了';
    } catch {
      note.textContent = '沒有下載完，再按一次';
    }
    button.disabled = false;
  };
}

void Promise.all([loadFaces(), ...covers.map((c) => c.decode().catch(() => undefined))]).then(() => {
  opening();
  const words = $<HTMLCanvasElement>('#words canvas');
  magazine(words, SONGS[0], true, () => [words.clientWidth, words.clientHeight]);
  screens();
  cards();
  requestAnimationFrame(beat);
});
void downloads();
