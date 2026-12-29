import { useEffect, useRef, type RefObject } from 'react';
import { Aura, EYE_H, EYE_W, type AuraManner } from './aura';
import type { Crop } from './bars';

const TICK_MS = 70;
/** Drawn this much past the page on every side: a blur is thin at its own edge. */
const PAST = 30;
let grain: string | null = null;
/** So faint it is not seen, but a dark colour running out to black over a whole screen shows steps without it. */
function grainUrl(): string {
  if (grain) return grain;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const d = g.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() < 0.5 ? 0 : 255;
    d.data[i + 3] = Math.random() * 6;
  }
  g.putImageData(d, 0, 0);
  return (grain = c.toDataURL());
}

/**
 * The colour round whatever stands at [host], over all of the element this is
 * put in. [picture] is asked for as it goes along: a film changes, a cover is
 * read once and only stirs.
 */
export function AuraView({ host, picture, crop, live, still, manner, mark, shown }: {
  host: RefObject<HTMLElement | null>;
  picture: () => CanvasImageSource | null;
  /** What of a film to leave out at each side. */
  crop?: Crop;
  /** Read again and again, as a film has to be. */
  live: boolean;
  /** The film is stopped: the light goes down to its embers. */
  still: boolean;
  manner: AuraManner;
  /** Which picture it is. */
  mark: string;
  shown: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ picture, crop, still, manner });
  now.current = { picture, crop, still, manner };
  useEffect(() => {
    const el = canvas.current;
    const page = el?.parentElement;
    if (!el || !page || !shown) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let aura: Aura | null = null;
    let image: ImageData | null = null;
    let read = false;
    let last = 0;
    let frame = 0;
    const eye = document.createElement('canvas');
    eye.width = EYE_W;
    eye.height = EYE_H;
    const see = eye.getContext('2d', { willReadFrequently: true })!;
    const g = el.getContext('2d')!;
    const step = (at: number) => {
      frame = requestAnimationFrame(step);
      if (at - last < TICK_MS) return;
      const dt = last ? Math.min(1, (at - last) / 1000) : 0;
      last = at;
      const W = page.clientWidth + PAST * 2;
      const H = page.clientHeight + PAST * 2;
      const spot = host.current;
      if (!W || !H || !spot) return;
      const cols = W >= H ? 96 : Math.max(24, Math.round((96 * W) / H));
      const rows = W >= H ? Math.max(24, Math.round((96 * H) / W)) : 96;
      if (!aura || aura.cols !== cols || aura.rows !== rows) {
        aura = new Aura(cols, rows, now.current.manner);
        el.width = cols;
        el.height = rows;
        image = g.createImageData(cols, rows);
        read = false;
      }
      aura.manner = now.current.manner;
      const source = now.current.picture();
      if (source && (live || !read)) {
        try {
          const cut = now.current.crop;
          if (cut && source instanceof HTMLVideoElement) {
            const [w, h] = [source.videoWidth, source.videoHeight];
            see.drawImage(source, w * cut.x, h * cut.y, w * (1 - cut.x * 2), h * (1 - cut.y * 2), 0, 0, EYE_W, EYE_H);
          } else see.drawImage(source, 0, 0, EYE_W, EYE_H);
          aura.look(see.getImageData(0, 0, EYE_W, EYE_H).data);
          read = true;
        } catch { /* a frame that isn't there yet */ }
      }
      if (!read) return;
      const here = page.getBoundingClientRect();
      const it = spot.getBoundingClientRect();
      aura.place({ x: ((it.left - here.left + PAST) / W) * cols, y: ((it.top - here.top + PAST) / H) * rows, w: (it.width / W) * cols, h: (it.height / H) * rows });
      aura.ease(dt, 0.7, now.current.still ? 0.3 : 1);
      aura.draw(image!.data, calm ? 0 : at / 1000);
      g.putImageData(image!, 0, 0);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [host, live, mark, shown]);
  return (
    <>
      <canvas ref={canvas} className="au-aura" style={{ inset: -PAST, width: `calc(100% + ${PAST * 2}px)`, height: `calc(100% + ${PAST * 2}px)` }} data-shown={shown || undefined} aria-hidden="true" />
      <span className="au-aura au-grain" data-shown={shown || undefined} style={{ backgroundImage: shown ? `url(${grainUrl()})` : undefined }} aria-hidden="true" />
    </>
  );
}
