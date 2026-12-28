import { useEffect, useRef, useState } from 'react';
import { desktop } from '@/desktop';
import { highestArtwork } from '@/lib/artwork';
import type { LyricLine } from '@/lyrics/model';
import { toast } from '@/state/toast';
import { useLook } from './look';
import { loadFaces, PAPER } from './Magazine';
import { ASCENT, hash, SERIF, Setter } from './setter';
import { PLAIN, toneAt, type Tone } from './tone';

/** One line of a song, to be kept as a picture (the phone's LyricCard.kt). */
export interface CardOf { line: LyricLine; index: number; track: string; title: string; artist: string; artworkUrl: string | null }
type Shape = 'desk' | 'phone' | 'square';
type Paper = 'sleeve' | 'black' | 'cover';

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
  const k = window.devicePixelRatio || 1;
  const [w, h] = [Math.round(screen.width * k), Math.round(screen.height * k)];
  return w >= h ? [Math.max(1920, w), Math.round((Math.max(1920, w) * h) / w)] : [w, h];
}

/** Draws the card, 400 units across an upright one and 800 across one on its side. */
export function drawCard(c: CanvasRenderingContext2D, card: CardOf, shape: Shape, paper: Paper, tone: Tone, art: HTMLImageElement | null): void {
  const [W, H] = [c.canvas.width, c.canvas.height];
  const lying = W > H;
  const u = lying ? W / 800 : W / 400;
  const w = W / u;
  const h = H / u;
  c.setTransform(u, 0, 0, u, 0, 0);
  c.globalAlpha = 1;
  if (paper === 'black') c.fillStyle = '#000';
  else {
    const g = c.createRadialGradient(w * 0.3, h * 0.24, 0, w * 0.3, h * 0.24, Math.max(w, h));
    g.addColorStop(0, tone.glow);
    g.addColorStop(0.45, tone.base);
    g.addColorStop(1, tone.deep);
    c.fillStyle = g;
  }
  c.fillRect(0, 0, w, h);
  const over = paper === 'cover' && !!art;
  if (over) {
    const k = Math.max(w / art.naturalWidth, h / art.naturalHeight);
    c.imageSmoothingQuality = 'high';
    c.drawImage(art, (w - art.naturalWidth * k) / 2, (h - art.naturalHeight * k) / 2, art.naturalWidth * k, art.naturalHeight * k);
    c.fillStyle = 'rgb(0 0 0 / 0.36)';
    c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, h * 0.5, 0, h);
    g.addColorStop(0, 'rgb(0 0 0 / 0)');
    g.addColorStop(1, 'rgb(0 0 0 / 0.6)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  // Clear of a phone's clock above; and on a desk, of the icons down its left and the bar along its foot.
  const [head, body] = shape === 'phone' ? [0.23, 0.53] : shape === 'square' ? [0.05, 0.75] : [0.08, 0.7];
  const page = new Setter({ w: lying ? w * 0.86 : w, h: h * body, song: hash(card.track), firm: over, grand: true }).set(card.line, card.index, false);
  const [ox, oy] = [lying ? w * 0.09 : 0, h * head];
  c.fillStyle = c.strokeStyle = PAPER;
  c.textBaseline = 'alphabetic';
  if (over) { c.shadowColor = 'rgb(0 0 0 / 0.5)'; c.shadowBlur = 24; }
  if (page.rule) {
    c.globalAlpha = 0.55;
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(ox + page.rule[0], oy + page.rule[1]);
    c.lineTo(ox + page.rule[2], oy + page.rule[3]);
    c.stroke();
  }
  for (const g of page.glyphs) {
    c.globalAlpha = g.alpha;
    c.font = g.font;
    c.fillText(g.text, ox + g.x, oy + g.y + g.px * ASCENT);
  }
  let x = lying ? ox + w * 0.86 * 0.065 : 26;
  const y = h * (head + body) + (shape === 'phone' ? 26 : (h * (1 - head - body)) / 2 - (lying ? h * 0.03 : 0));
  c.globalAlpha = 1;
  if (!over && art) {
    c.drawImage(art, x, y - 26, 52, 52);
    x += 66;
  }
  const fit = (text: string, room: number) => {
    let t = text;
    while (t.length > 1 && c.measureText(t).width > room) t = t.slice(0, -2) + '…';
    return t;
  };
  c.font = `600 17px ${SERIF}`;
  c.fillText(fit(card.title, w * 0.9 - x), x, y - 3);
  c.globalAlpha = 0.66;
  c.font = `300 13px ${SERIF}`;
  c.fillText(fit(card.artist, w * 0.9 - x), x, y + 18);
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

export function LyricCard({ card, onClose }: { card: CardOf; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shape, setShape] = useState<Shape>('desk');
  const [paper, setPaper] = useState<Paper>(useLook.getState().sleeve ? 'sleeve' : 'black');
  const [art, setArt] = useState<{ image: HTMLImageElement | null; tone: Tone } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void Promise.all([picture(card.artworkUrl), card.artworkUrl ? toneAt(card.artworkUrl).catch(() => PLAIN) : PLAIN, loadFaces()]).then(([image, tone]) => live && setArt({ image, tone }));
    return () => { live = false; };
  }, [card]);
  const [w, h] = sizeOf(shape);
  useEffect(() => {
    const el = canvas.current;
    if (!el || !art) return;
    el.width = w;
    el.height = h;
    drawCard(el.getContext('2d')!, card, shape, paper, art.tone, art.image);
  }, [art, card, shape, paper, w, h]);
  const send = (to: (png: Uint8Array) => Promise<unknown>, done: string) => {
    const el = canvas.current;
    if (!el || busy) return;
    setBusy(true);
    el.toBlob((blob) => {
      void (async () => {
        const ok = blob ? await to(new Uint8Array(await blob.arrayBuffer())).catch(() => null) : null;
        toast(ok ? done : '沒有成功，再試一次看看');
        setBusy(false);
      })();
    }, 'image/png');
  };
  const own = desktop?.aulait;
  const file = `${card.title} - ${card.line.text.trim()}`.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80);
  return (
    <div className="au-over" onClick={onClose} role="dialog" aria-label="歌詞卡片">
      <div className="flex max-h-full flex-col items-center gap-5 p-8" onClick={(e) => e.stopPropagation()}>
        <canvas ref={canvas} width={w} height={h} className="rounded-[10px] ring-1 ring-(--au-paper)/20" style={{ aspectRatio: `${w} / ${h}`, width: `min(82vw, ${((68 * w) / h).toFixed(2)}vh)` }} />
        <div className="flex flex-wrap justify-center gap-x-8">
          <Choices label="形狀" of={[['desk', '桌布'], ['phone', '手機'], ['square', '方形']]} picked={shape} onPick={setShape} />
          <Choices label="底色" of={[['sleeve', '封面色'], ['black', '全黑'], ['cover', '封面']]} picked={paper} onPick={setPaper} />
        </div>
        <div className="flex">
          <button type="button" className="au-act" disabled={busy || !art} onClick={() => send((png) => own?.savePicture(file, png) ?? Promise.resolve(null), '已存到「圖片」裡的 Au Lait 資料夾')}>儲存</button>
          <button type="button" className="au-act" disabled={busy || !art} onClick={() => send((png) => own?.copyPicture(png) ?? Promise.resolve(null), '已複製，可以直接貼上')}>複製</button>
          {shape === 'desk' && <button type="button" className="au-act" disabled={busy || !art} onClick={() => send((png) => own?.setWallpaper(png) ?? Promise.resolve(null), '已設成桌布')}>設成桌布</button>}
          <button type="button" className="au-act opacity-60" onClick={onClose}>關閉</button>
        </div>
      </div>
    </div>
  );
}
