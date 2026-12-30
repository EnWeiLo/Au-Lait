import { useEffect, useMemo, useRef, useState } from 'react';
import type { Track } from '@/data/music/types';
import { openSpotifySignIn, spotifyAsks, useSpotifyAuth } from '@/extension/useSpotifyAuth';
import { animatedCovers } from '@/playback/animatedArtDownload';
import { highestArtwork } from '@/lib/artwork';
import { isGap, type LyricLine } from '@/lyrics/model';
import { toast } from '@/state/toast';
import { computer, PLACE } from './computer';
import { Btn } from './Btn';
import { cardLines, cardPick, cardStep, fadeOf, verse, type Shape } from './cardWords';
import { covering, film } from './film';
import { loadFaces, PAPER } from './Magazine';
import { ASCENT, cardPage, hash, SERIF } from './setter';
import { PLAIN, toneAt, type Tone } from './tone';

/** Where in a song a card is taken from: all its lines, and the one that was held (the phone's LyricCard.kt). */
export interface CardOf { lines: LyricLine[]; index: number; track: Track | null; id: string; title: string; artist: string; artworkUrl: string | null }
/** What a card says. */
export interface Words { lines: LyricLine[]; index: number; id: string; title: string; artist: string }
type Paper = 'fade' | 'sleeve' | 'black' | 'cover';
type Source = 'canvas' | 'apple';
const COUNTS = [1, 2, 3, 4] as const;
const GLASS_LINE = 'M73.20,44.99 A10.4,10.4 0 0 1 73.20,63.01 L45.45,79.03 A10.4,10.4 0 0 1 29.85,70.02 L29.85,37.98 A10.4,10.4 0 0 1 45.45,28.97 Z';
const DRINK_LINE = 'M35.5 54.5 C41 50.5 46 51.2 51 54.8 S60.5 59.6 68.5 55.6';
const GLASS = () => new Path2D(GLASS_LINE);
const DRINK = () => new Path2D(DRINK_LINE);

const NO_HINT = 'au-no-spotify-hint';

/** Offers the sign-in that finds more moving covers, where they are looked for; once told no, it stays away. */
function SpotifyHint({ asks, signedIn }: { asks: 'in' | 'again' | null; signedIn: boolean }) {
  const [off, setOff] = useState(() => { try { return localStorage.getItem(NO_HINT) === '1'; } catch { return false; } });
  // Signed in after all: should that run out one day, it is worth saying.
  useEffect(() => { if (signedIn) { setOff(false); try { localStorage.removeItem(NO_HINT); } catch { /* only a convenience */ } } }, [signedIn]);
  if (!asks || off) return null;
  return (
    <div className="flex flex-col items-center pb-1 text-[13px]">
      <div className="flex items-center gap-5">
        <button type="button" className="h-9 cursor-pointer border-0 bg-transparent p-0 text-inherit underline decoration-(--au-paper)/35 underline-offset-[5px]" onClick={openSpotifySignIn}>
          {asks === 'again' ? 'Spotify 登入過期了，重新登入' : '登入 Spotify，找更多動態封面'}
        </button>
        <button type="button" className="h-9 cursor-pointer border-0 bg-transparent p-0 text-inherit opacity-50" onClick={() => { setOff(true); try { localStorage.setItem(NO_HINT, '1'); } catch { /* only a convenience */ } }}>不用了</button>
      </div>
      <span className="text-[12px] opacity-40">登入資料只留在這台裝置。這不是 Spotify 官方開放的用法。</span>
    </div>
  );
}

/** How the last card was set, for the next one. */
interface Kept { shape: Shape; paper: Paper; signed: boolean }
const KEPT = 'au-card';
function kept(): Kept {
  const last: Kept = { shape: 'desk', paper: 'fade', signed: false };
  try {
    const was = JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Partial<Kept>;
    if (['desk', 'phone', 'story', 'square'].includes(was.shape ?? '')) last.shape = was.shape!;
    if (['fade', 'black', 'sleeve', 'cover'].includes(was.paper ?? '')) last.paper = was.paper!;
    last.signed = was.signed === true;
  } catch { /* the first card there is */ }
  return last;
}

/** Dark coming on along [g] without an edge at either end. */
function dusk(g: CanvasGradient, from: number, gone: number): CanvasGradient {
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    g.addColorStop(from + (gone - from) * t, `rgb(0 0 0 / ${(t * t * (3 - 2 * t)).toFixed(3)})`);
  }
  return g;
}

const picture = async (url: string | null): Promise<HTMLImageElement | null> => {
  if (!url) return null;
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.referrerPolicy = 'no-referrer';
  image.src = highestArtwork(url);
  return image.decode().then(() => image, () => null);
};

export function sizeOf(shape: Shape): [number, number] {
  if (shape === 'square') return [1440, 1440];
  if (shape === 'phone') return [1440, 3120];
  if (shape === 'story') return [1440, 2560];
  const k = window.devicePixelRatio || 1;
  const [w, h] = [Math.round(screen.width * k), Math.round(screen.height * k)];
  return w >= h ? [Math.max(1920, w), Math.round((Math.max(1920, w) * h) / w)] : [w, h];
}

/**
 * Draws the card, 400 units across an upright one and 800 across one on its
 * side. With a [moving] picture to stand behind, its place is left clear.
 */
export function drawCard(c: CanvasRenderingContext2D, card: Words, shape: Shape, paper: Paper, tone: Tone, art: HTMLImageElement | null, moving: { tall: boolean } | null = null, signed = false): void {
  const [W, H] = [c.canvas.width, c.canvas.height];
  const lying = W > H;
  const u = lying ? W / 800 : W / 400;
  const w = W / u;
  const h = H / u;
  c.setTransform(u, 0, 0, u, 0, 0);
  c.clearRect(0, 0, w, h);
  c.globalAlpha = 1;
  c.imageSmoothingQuality = 'high';
  const over = paper === 'cover' && (!!art || !!moving);
  const fade = paper === 'fade' ? fadeOf(shape, w / h, !!moving?.tall) : null;
  if (!moving) {
    if (paper === 'black' || fade) c.fillStyle = '#000';
    else {
      const g = c.createRadialGradient(w * 0.3, h * 0.24, 0, w * 0.3, h * 0.24, Math.max(w, h));
      g.addColorStop(0, tone.glow);
      g.addColorStop(0.45, tone.base);
      g.addColorStop(1, tone.deep);
      c.fillStyle = g;
    }
    c.fillRect(0, 0, w, h);
  }
  if (over) {
    if (!moving && art) c.drawImage(art, ...covering(art.naturalWidth, art.naturalHeight, w, h), 0, 0, w, h);
    c.fillStyle = 'rgb(0 0 0 / 0.36)';
    c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, h * 0.5, 0, h);
    g.addColorStop(0, 'rgb(0 0 0 / 0)');
    g.addColorStop(1, 'rgb(0 0 0 / 0.6)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  if (fade && lying) {
    // On its side the cover stands whole at the right, and goes out towards the words.
    if (art) c.drawImage(art, w - h, 0, h, h);
    c.fillStyle = dusk(c.createLinearGradient(w, 0, w - h, 0), 0.42, 0.985);
    c.fillRect(0, 0, w, h);
  } else if (fade) {
    if (!moving && art) c.drawImage(art, ...covering(art.naturalWidth, art.naturalHeight, w, h * fade.picture), 0, 0, w, h * fade.picture);
    c.fillStyle = dusk(c.createLinearGradient(0, 0, 0, h), fade.from, fade.gone);
    c.fillRect(0, 0, w, h);
  }
  // Clear of a phone's clock above; and on a desk, of the icons down its left and the bar along its foot.
  const [head, foot] = fade && !lying ? [fade.top, fade.foot] : shape === 'phone' ? [0.23, 0.76] : shape === 'story' ? [0.12, 0.8] : shape === 'square' ? [0.05, 0.8] : [0.08, 0.78];
  const body = foot - head;
  const lit = over || !!fade;
  const [ox, oy] = [lying ? w * 0.09 : 0, h * head];
  const room = lying ? w * (fade ? 0.56 : 0.86) : w;
  c.textBaseline = 'alphabetic';
  if (lit) { c.shadowColor = 'rgb(0 0 0 / 0.5)'; c.shadowBlur = 24; }
  c.fillStyle = c.strokeStyle = PAPER;
  const [one] = card.lines;
  if (card.lines.length === 1 && one) {
    const { page, k, drop } = cardPage(one, card.index, { w: room, h: h * body, song: hash(card.id), firm: lit, grand: true }, !!fade && !lying);
    c.save();
    c.translate(ox, oy + drop);
    c.scale(k, k);
    if (page.rule) {
      c.globalAlpha = 0.55;
      c.lineWidth = 0.7 / k;
      c.beginPath();
      c.moveTo(page.rule[0], page.rule[1]);
      c.lineTo(page.rule[2], page.rule[3]);
      c.stroke();
    }
    for (const g of page.glyphs) {
      c.globalAlpha = g.alpha;
      c.font = g.font;
      c.fillText(g.text, g.x, g.y + g.px * ASCENT);
    }
    c.restore();
  } else {
    const edge = lying ? room * 0.065 : 26;
    const face = (px: number) => `400 ${px}px ${SERIF}`;
    const set = verse(card.lines.map((l) => l.text), room - edge * 2, h * body, (text, px) => { c.font = face(px); return c.measureText(text).width; });
    c.font = face(set.px);
    c.globalAlpha = 0.96;
    const y0 = oy + Math.min(h * body - set.tall - 10, fade && !lying ? Infinity : (h * body - set.tall) / 2);
    for (const r of set.rows) c.fillText(r.text, ox + edge, y0 + r.y + set.px * 1.02);
  }
  let x = lying ? ox + room * 0.065 : 26;
  const y = h * foot + (shape === 'phone' ? 26 : (h * (1 - foot)) / 2 - (lying ? h * 0.03 : 0));
  c.globalAlpha = 1;
  if (!over && !fade && art) {
    c.drawImage(art, x, y - 26, 52, 52);
    x += 66;
  }
  const fit = (text: string, space: number) => {
    let t = text;
    while (t.length > 1 && c.measureText(t).width > space) t = t.slice(0, -2) + '…';
    return t;
  };
  const mark = w - (lying ? w * 0.05 : 26) - 24;
  const end = Math.min(lying && fade ? ox + room : w * 0.9, signed ? mark - 14 : w);
  c.font = `600 17px ${SERIF}`;
  c.fillText(fit(card.title, end - x), x, y - 3);
  c.globalAlpha = 0.66;
  c.font = `300 13px ${SERIF}`;
  c.fillText(fit(card.artist, end - x), x, y + 18);
  if (signed) {
    // The app's mark in one line, on the row of the song's name (the phone's CardMark).
    c.save();
    c.globalAlpha = 0.72;
    c.translate(mark, y - 14);
    c.scale(24 / 58, 24 / 58);
    c.translate(-25, -25);
    c.lineJoin = c.lineCap = 'round';
    c.lineWidth = 3.1;
    c.stroke(GLASS());
    c.lineWidth = 2.6;
    c.stroke(DRINK());
    c.restore();
  }
  c.globalAlpha = 1;
  c.shadowBlur = 0;
  c.shadowColor = 'transparent';
}

function Choices<T extends string>({ of, picked, onPick, label }: { of: [T, string][]; picked: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="flex" role="radiogroup" aria-label={label}>
      {of.map(([v, name]) => <button key={v} type="button" role="radio" aria-checked={v === picked} className="au-choice" onClick={() => onPick(v)}>{name}</button>)}
    </div>
  );
}

/** All of the song to choose from; what is chosen is lit, with a rule down its side. */
function Song({ lines, from, to, onPick }: { lines: LyricLine[]; from: number; to: number; onPick: (i: number) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const el = list.current;
    const row = el?.querySelector<HTMLElement>(`[data-line="${from}"]`);
    if (!el || !row) return;
    // Brought into sight if it isn't, and left alone if it is.
    const top = row.offsetTop - el.scrollTop;
    if (first.current || top < el.clientHeight * 0.12 || top > el.clientHeight * 0.8) el.scrollTo({ top: row.offsetTop - el.clientHeight * 0.38, behavior: first.current ? 'instant' : 'smooth' });
    first.current = false;
  }, [from]);
  return (
    <div ref={list} className="au-song au-serif" role="group" aria-label="選歌詞">
      {lines.map((l, i) => (isGap(l) || !l.text.trim() ? null : (
        <button key={i} type="button" data-line={i} aria-pressed={i >= from && i <= to} onClick={() => onPick(i)}>{l.text}</button>
      )))}
    </div>
  );
}

const ROOMY = '(min-width: 900px)';
/** Whether there is room for the song beside the card. */
function useRoomy(): boolean {
  const [roomy, setRoomy] = useState(() => matchMedia(ROOMY).matches);
  useEffect(() => {
    const m = matchMedia(ROOMY);
    const on = () => setRoomy(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return roomy;
}

export function LyricCard({ card, onClose }: { card: CardOf; onClose: () => void }) {
  // The card at its full size is never on the page; what is shown is drawn again as small as it stands.
  const [whole] = useState(() => document.createElement('canvas'));
  const view = useRef<HTMLCanvasElement>(null);
  const clip = useRef<HTMLVideoElement>(null);
  const [shape, setShape] = useState<Shape>(() => kept().shape);
  const [paper, setPaper] = useState<Paper>(() => kept().paper);
  const [signed, setSigned] = useState(() => kept().signed);
  useEffect(() => { try { localStorage.setItem(KEPT, JSON.stringify({ shape, paper, signed })); } catch { /* only a convenience */ } }, [shape, paper, signed]);
  const [at, setAt] = useState(card.index);
  const [count, setCount] = useState(1);
  const roomy = useRoomy();
  const [open, setOpen] = useState(false);
  // Until a line has been touched, what is taken is only where the song happened to be.
  const fresh = useRef(true);
  const pick = (on: number) => {
    const next = cardPick(card.lines, at, count, on, fresh.current);
    fresh.current = false;
    setAt(next.at);
    setCount(next.count);
  };
  const go = (to: number | null) => { if (to !== null) { fresh.current = true; setAt(to); } };
  const [art, setArt] = useState<{ image: HTMLImageElement | null; tone: Tone } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const stop = useRef(new AbortController());
  useEffect(() => { const s = (stop.current = new AbortController()); return () => s.abort(); }, []);
  useEffect(() => {
    let live = true;
    void Promise.all([picture(card.artworkUrl), card.artworkUrl ? toneAt(card.artworkUrl).catch(() => PLAIN) : PLAIN, loadFaces([card.title, card.artist, ...card.lines.map((l) => l.text)].join(''))]).then(([image, tone]) => live && setArt({ image, tone }));
    return () => { live = false; };
  }, [card]);

  // ---- A cover that moves, if the song has one ----
  const spotify = useSpotifyAuth();
  const signedIn = spotify.state === 'ready' && spotify.auth.signedIn;
  const [clips, setClips] = useState<Awaited<ReturnType<typeof animatedCovers>> | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [film0, setFilm0] = useState<{ of: Source; url: string } | null>(null);
  useEffect(() => {
    let live = true;
    void (card.track ? animatedCovers(card.track, signedIn) : Promise.resolve({})).catch(() => ({})).then((c) => live && setClips(c));
    return () => { live = false; };
  }, [card, signedIn]);
  useEffect(() => {
    const get = source && clips?.[source];
    if (!get) return;
    let url: string | null = null;
    let live = true;
    get().then(
      (bytes) => { if (live) setFilm0({ of: source, url: (url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'video/mp4' }))) }); },
      () => { if (live) { toast('這支動態封面抓不下來'); setSource(null); } },
    );
    return () => { live = false; setFilm0(null); if (url) URL.revokeObjectURL(url); };
  }, [clips, source]);
  const pictured = paper === 'fade' || paper === 'cover';
  const still = shape === 'desk' || shape === 'phone';
  const wanted = pictured && !still ? source : null;
  const moving = wanted && film0?.of === wanted ? film0 : null;

  const [w, h] = sizeOf(shape);
  const deep = moving && paper === 'fade' ? fadeOf(shape, w / h, moving.of === 'canvas').picture : 1;
  const words = useMemo<Words>(() => ({ ...card, lines: cardLines(card.lines, at, count), index: at }), [card, at, count]);
  useEffect(() => {
    const el = view.current;
    if (!el || !art) return;
    const small = Math.min(1, (el.clientWidth * devicePixelRatio) / w);
    for (const [to, k] of [[whole, 1], [el, small]] as const) {
      to.width = Math.round(w * k);
      to.height = Math.round(h * k);
      drawCard(to.getContext('2d')!, words, shape, paper, art.tone, art.image, moving && { tall: moving.of === 'canvas' }, signed);
    }
  }, [art, words, shape, paper, w, h, moving, whole, signed]);

  const own = computer;
  const file = `${card.title} - ${words.lines[0]?.text.trim() ?? ''}`.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80);
  const send = (to: (png: Uint8Array) => Promise<unknown>, note: string) => {
    if (busy) return;
    setBusy(true);
    whole.toBlob((blob) => {
      void (async () => {
        const ok = blob ? await to(new Uint8Array(await blob.arrayBuffer())).catch(() => null) : null;
        toast(ok ? note : '沒有成功，再試一次看看');
        setBusy(false);
      })();
    }, 'image/png');
  };
  const shoot = async () => {
    const [v, off] = [clip.current, stop.current.signal];
    if (!v || busy) return;
    setBusy(true);
    setDone(0);
    try {
      const mp4 = await film(v, whole, 1080, Math.round((1080 * h) / w / 2) * 2, deep, (p) => setDone(Math.floor(p * 100)), off);
      toast((await own.saveVideo?.(file, mp4)) ? PLACE.film : '沒有成功，再試一次看看');
    } catch (error) {
      if (!off.aborted) { console.warn('[card] film', error); toast('影片沒有做成，再試一次看看'); }
    }
    setBusy(false);
    setDone(null);
  };
  const [before, after] = [cardStep(card.lines, at, -1), cardStep(card.lines, at, 1)];
  const has = !!clips && (!!clips.canvas || !!clips.apple);
  const last = card.lines.indexOf(words.lines.at(-1)!);
  const song = <Song lines={card.lines} from={at} to={last} onPick={pick} />;
  return (
    <div className="au-over" onClick={onClose} role="dialog" aria-label="歌詞卡片">
      <div className="flex h-full max-h-full items-center justify-center gap-4">
      <div className="flex max-h-full flex-col items-center gap-3 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="relative overflow-hidden rounded-[10px] bg-black ring-1 ring-(--au-paper)/20" style={{ aspectRatio: `${w} / ${h}`, width: `min(${roomy ? '100vw - 420px' : '82vw'}, ${((58 * w) / h).toFixed(2)}vh)` }}>
          {moving && <video ref={clip} src={moving.url} autoPlay loop muted playsInline className="absolute inset-x-0 top-0 w-full object-cover" style={{ height: `${deep * 100}%` }} />}
          <canvas ref={view} className="absolute inset-0 h-full w-full" />
        </div>
        <fieldset disabled={busy} className="m-0 flex min-w-0 flex-col items-center gap-1 border-0 p-0">
          <div className="flex items-center">
            <Btn glyph="previous" label="上一句" size={18} disabled={before === null} onClick={() => go(before)} />
            {roomy ? <Choices label="句數" of={COUNTS.map((n) => [String(n), `${n} 句`])} picked={String(words.lines.length)} onPick={(n) => setCount(Number(n))} /> : (
              <button type="button" className="au-chosen au-serif" aria-expanded={open} onClick={() => { fresh.current = true; setOpen(true); }}>
                <span>{words.lines[0]?.text}</span><small>{words.lines.length > 1 ? `等 ${words.lines.length} 句` : '選歌詞'}</small>
              </button>
            )}
            <Btn glyph="next" label="下一句" size={18} disabled={after === null} onClick={() => go(after)} />
          </div>
          <div className="flex flex-wrap justify-center gap-x-8">
            <Choices label="形狀" of={[['desk', '電腦桌布'], ['phone', '手機桌布'], ['story', '限時動態'], ['square', '方形']]} picked={shape} onPick={setShape} />
            <Choices label="底色" of={[['fade', '融入黑底'], ['black', '全黑'], ['sleeve', '封面色'], ['cover', '封面滿版']]} picked={paper} onPick={setPaper} />
          </div>
          <div className="flex h-11 items-center">
            {!pictured ? null : !has ? (
              <span className="text-[13px] opacity-45">{clips ? '這首沒有動態封面' : '正在找動態封面…'}</span>
            ) : (
              <Choices label="封面" of={[['', '靜態'], ...(clips.canvas ? [['canvas', 'Canvas'] as [string, string]] : []), ...(clips.apple ? [['apple', '動態封面'] as [string, string]] : [])]}
                picked={still ? '' : (source ?? '')}
                // A wallpaper can't move; a story can.
                onPick={(v) => { setSource((v || null) as Source | null); if (v && still) setShape('story'); }} />
            )}
          </div>
          {pictured && <SpotifyHint asks={spotifyAsks(spotify)} signedIn={signedIn} />}
        </fieldset>
        <div className="flex">
          <button type="button" role="switch" aria-checked={signed} aria-label="卡片右下角放 Au Lait 圖示" title="卡片右下角放 Au Lait 圖示" disabled={busy} className={`au-act ${signed ? '' : 'opacity-40!'}`} onClick={() => setSigned(!signed)}>
            <svg width="24" height="24" viewBox="25 25 58 58" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={GLASS_LINE} strokeWidth="3.1" /><path d={DRINK_LINE} strokeWidth="2.6" /></svg>
          </button>
          {done !== null ? <span className="au-act opacity-70" aria-live="polite">影片製作中 {done}%</span> : wanted ? (
            <button type="button" className="au-act" disabled={busy || !art || !moving} onClick={() => void shoot()}>{moving ? '存影片' : '載入中…'}</button>
          ) : (
            <>
              <button type="button" className="au-act" disabled={busy || !art} onClick={() => send((png) => own.savePicture(file, png), PLACE.picture)}>存圖</button>
              <button type="button" className="au-act" disabled={busy || !art} onClick={() => send((png) => own.copyPicture(png), '已複製，可以直接貼上')}>複製</button>
              {shape === 'desk' && own.setWallpaper && <button type="button" className="au-act" disabled={busy || !art} onClick={() => send((png) => own.setWallpaper!(png), '已設成桌布')}>設成桌布</button>}
            </>
          )}
          <button type="button" className="au-act opacity-60" onClick={onClose}>{done !== null ? '取消' : '關閉'}</button>
        </div>
      </div>
      {roomy && <div className="h-[min(78vh,760px)] w-[320px] shrink-0" inert={busy} onClick={(e) => e.stopPropagation()}>{song}</div>}
      </div>
      {open && !roomy && (
        <div className="absolute inset-0 flex flex-col items-center bg-black px-6 pt-4 pb-5" role="dialog" aria-label="選歌詞" onClick={(e) => e.stopPropagation()}>
          <div className="min-h-0 w-full max-w-[560px] flex-1">{song}</div>
          <div className="flex w-full max-w-[560px] items-center justify-between"><span className="text-[13px] opacity-45">最多連續 4 句</span><button type="button" className="au-act" onClick={() => setOpen(false)}>好</button></div>
        </div>
      )}
    </div>
  );
}
