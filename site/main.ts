import { drawCard, sizeOf } from '@/aulait/Card';
import { loadFaces } from '@/aulait/Magazine';
import { toneOf } from '@/aulait/tone';
import { line } from '@/lyrics/model';
import { beat, calm, $, whileSeen, type Song } from './shared';
import { glide } from './glide';
import { show } from './show';

/**
 * Au Lait's introduction. What moves here is the player's own: its opening, the
 * way it sets a line, the cards it draws. The songs and their covers are made
 * up for this page.
 */
// ---- Four songs there are not ----
const song = (title: string, artist: string, cover: string, words: [string, number][]): Song => {
  let at = 0;
  const lines = words.map(([text, seconds]) => { const l = line(at, text); at += seconds * 1000; return l; });
  return { title, artist, cover: `covers/${cover}.jpg`, lines, length: at };
};
const SONGS = [
  song('Streetlights', 'Night Shift Choir', 'night', [['the city turns its volume down', 4]]),
  song('Low Tide', 'Harbour Radio', 'tide', [['the sea gives yesterday back', 4]]),
  song('Half Past Three', 'The Window Seats', 'window', [['nowhere to be', 4], ['and right on time', 4], ['the cat knew it first', 4]]),
  song('Sugar, No Rush', 'Oat & Friends', 'sugar', [
    ['Stir it slowly', 3.4], ['let the morning find its color', 3.8], ['Sugar, no rush', 3.6], ['the kettle keeps our time', 3.6], ['half awake is still awake', 3.8], ['Sugar, no rush', 4],
  ]),
] as const;

const covers = SONGS.map((s) => { const i = new Image(); i.src = s.cover; return i; });
const toneOfCover = (image: HTMLImageElement) => {
  const c = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }).getContext('2d', { willReadFrequently: true })!;
  c.drawImage(image, 0, 0, 48, 48);
  return toneOf(c.getImageData(0, 0, 48, 48).data, 48, 48);
};

// ---- Cards ----
type CardShape = 'desk' | 'story';
interface Shown { song: number; line: number; count: number; shape: CardShape; paper: 'fade' | 'black' | 'sleeve' | 'cover'; film?: boolean }
const CARDS: Shown[][] = [
  [{ song: 0, line: 0, count: 1, shape: 'desk', paper: 'fade' }, { song: 3, line: 4, count: 1, shape: 'desk', paper: 'sleeve' }],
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
  if (!desk) { button.onclick = () => { location.href = 'https://github.com/EnWeiLo/Au-Lait/tree/olei-pc-update'; }; return; }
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
  glide(show(SONGS[3]));
  cards();
  requestAnimationFrame(beat);
});
void downloads();
