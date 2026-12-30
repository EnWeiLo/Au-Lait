import type { Stop } from './glide';
import { Aura, EYE_H, EYE_W, LIGHT } from '@/aulait/aura';
import { LINES, type GlyphName } from '@/aulait/Glyph';
import { drawPage } from '@/aulait/Magazine';
import { drawOpening } from '@/aulait/Opening';
import { chorusOf, hash, Setter, type Page } from '@/aulait/setter';
import { brew } from './brew';
import { $, calm, clamp, ease, fit, mix, whileSeen, type Song } from './shared';

/**
 * From the cup on the cover to the bottom of the cup in the film. The coffee
 * runs down and becomes the first line of the first page; round that page a
 * phone closes in, is drawn out into a tablet and a computer, there the cover
 * turns into a film, and it goes the same way back. One frame, one song.
 */
interface Rect { x: number; y: number; w: number; h: number }
const px = (n: number) => `${n.toFixed(2)}px`;
const glyph = (name: GlyphName, size: number) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${LINES[name]}"/></svg>`;
const place = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k}:${v}px`).join(';');

/** Sizes are the real ones; the whole of it is made to fit. */
interface Device { w: number; h: number; round: number }
const PHONE: Device = { w: 390, h: 867, round: 36 };
const TABLET: Device = { w: 1024, h: 768, round: 26 };
const DESK: Device = { w: 1440, h: 900, round: 10 };
interface Stage { on: Device; plate: Rect; dim?: number; words: Rect; grand?: boolean; strip?: boolean; film?: boolean; dress: (s: Song) => string }

const name = (s: Song, big: number, small: number, where: string) => `<div class="name" style="${where}"><b style="font-size:${big}px;line-height:1.4">${s.title}</b><span style="font-size:${small}px;line-height:1.5">${s.artist}</span></div>`;
const slim = (s: Song, where: string) => `<div class="name inline" style="${where}"><b style="font-size:17px">${s.title}</b><span style="font-size:13px">${s.artist}</span></div>`;
const bar = (where: string) => `<div class="bar" style="${where}"><i data-song></i></div>`;
const keys = (where: string) => `<div class="keys" style="${where}">${glyph('shuffle', 20)}${glyph('previous', 27)}<span class="big" style="width:62px;height:62px">${glyph('pause', 28)}</span>${glyph('next', 27)}${glyph('repeat', 20)}</div>`;
const tools = (where: string) => `<div class="keys" style="${where}">${(['video', 'lyrics', 'queue', 'swap', 'card', 'moon'] as const).map((g) => glyph(g, 20)).join('')}</div>`;
const today = new Intl.DateTimeFormat('zh-TW', { month: 'long', day: 'numeric', weekday: 'long' }).format() + '　' + new Date().toTimeString().slice(0, 5);
const clock = (size: number, where: string) => `<div class="clock" style="font-size:${size}px;line-height:1.5;${where}">${today}</div>`;

/** The stops on the way, after the open page. */
const STAGES: Stage[] = [
  { on: PHONE, plate: { x: 26, y: 58, w: 64, h: 64 }, words: { x: 0, y: 150, w: 390, h: 480 }, dress: (s) =>
    name(s, 21, 13.5, place({ left: 106, top: 62 })) + bar(place({ left: 28, right: 28, top: 676 })) + keys(place({ left: 34, right: 34, top: 702 })) + tools(place({ left: 34, right: 34, top: 798 })) },
  { on: TABLET, plate: { x: 58, y: 672, w: 66, h: 66 }, dim: 0.62, words: { x: 0, y: 14, w: 1024, h: 640 }, grand: true, dress: (s) =>
    name(s, 21, 14, `opacity:.55;${place({ left: 142, top: 680 })}`) + clock(19, place({ right: 58, top: 692 })) },
  { on: DESK, plate: { x: 79, y: 81, w: 475, h: 475 }, words: { x: 597, y: 52, w: 795, h: 796 }, dress: (s) =>
    name(s, 25, 16, place({ left: 79, top: 572 })) + bar(place({ left: 79, top: 656, width: 475 })) + keys(place({ left: 137, top: 698, width: 360 }))
    + `<div class="keys" style="${place({ left: 90, top: 786 })}">${glyph('volume', 20)}</div><div class="bar" style="opacity:.7;${place({ left: 124, top: 796, width: 150 })}"><i style="transform:scaleX(.7)"></i></div>` + tools(place({ left: 300, top: 786, width: 254 })) },
  { on: DESK, film: true, plate: { x: 245, y: 58, w: 950, h: 534 }, words: { x: 0, y: 606, w: 1440, h: 270 }, strip: true, dress: (s) =>
    slim(s, place({ left: 79, top: 14 })) + clock(16, place({ right: 79, top: 14 })) },
  { on: TABLET, film: true, plate: { x: 102, y: 62, w: 820, h: 461 }, words: { x: 0, y: 536, w: 1024, h: 210 }, strip: true, dress: (s) =>
    slim(s, place({ left: 44, top: 18 })) + clock(15, place({ right: 44, top: 18 })) },
  { on: PHONE, film: true, plate: { x: 0, y: 128, w: 390, h: 219 }, words: { x: 0, y: 360, w: 390, h: 440 }, grand: true, dress: (s) =>
    slim(s, place({ left: 28, top: 64 })) },
];
const between = (a: Rect, b: Rect, t: number): Rect => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t) });
const times = (r: Rect, k: number): Rect => ({ x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k });

/** The way from one stop to the next: how much is added at the ends, and when in it the frame leaves and has arrived. */
const [LEAD, SPARE, LEAVES, ARRIVES] = [0.12, 0.55, 0.26, 0.9];

export function show(song: Song): () => Stop[] {
  const cover = $<HTMLElement>('#cover');
  const outer = $<HTMLElement>('#screens');
  const hold = $<HTMLElement>('.hold');
  const frame = $<HTMLElement>('.frame');
  const plate = $<HTMLElement>('.plate');
  const film = $<HTMLCanvasElement>('.film');
  const words = $<HTMLCanvasElement>('.words');
  const chorus = chorusOf(song.lines);
  const pages = new Map<string, Page>();
  /** When the song began: as its first page is reached, and not before. */
  let began = 0;

  const pageOf = (i: number, w: number, h: number, grand: boolean, strip: boolean): Page => {
    const key = `${i} ${w} ${h} ${grand} ${strip}`;
    let page = pages.get(key);
    if (!page) {
      if (pages.size > 60) pages.clear();
      pages.set(key, (page = new Setter({ w, h, song: hash(song.title), grand, strip }).set(song.lines[i]!, i, chorus.has(i))));
    }
    return page;
  };
  /** Pages keep a little above the middle; a strip has its own place. */
  const shift = (page: Page, h: number, strip: boolean) => (strip ? 0 : ((h - page.box.top - page.box.bottom) / 2) * 0.72);

  // ---- The cover, and what runs down from it ----
  const mark = $<HTMLCanvasElement>('#opening');
  const down = $<HTMLElement>('.down');
  const pour = $<SVGPathElement>('.pour path');
  const coffee = $<SVGLinearGradientElement>('#coffee');
  let course = '';
  let length = 0;
  let last = 0;
  const HELD = 1.19;
  let from = 0;
  let drawnMark = '';
  whileSeen(cover, (now) => {
    from ||= now + 350;
    const [w, h] = [cover.clientWidth, cover.clientHeight];
    const s = clamp(scrollY / h);
    const t = calm ? HELD : Math.min(HELD, Math.max(0, (now - from) / 1000) * 0.72);
    const drunk = ease(s, 0.02, 0.8);
    const key = `${t} ${w} ${h} ${drunk.toFixed(3)}`;
    if (key !== drawnMark) { drawnMark = key; drawOpening(fit(mark, w, h), w, h, t, null, drunk); }
    down.style.opacity = t < HELD ? '0' : String(1 - ease(s, 0, 0.06));

    if (course !== `${w} ${h}`) {
      course = `${w} ${h}`;
      // Down the middle, and along the rule that stands in the first page.
      const page = pageOf(0, w, h, true, false);
      const y = h + shift(page, h, false);
      const [x0, y0, x1, y1] = page.rule ?? [w * 0.35, h * 0.5, w * 0.65, h * 0.5];
      const [a, b] = Math.abs(x0 - w / 2) < Math.abs(x1 - w / 2) ? [[x0, y0], [x1, y1]] as const : [[x1, y1], [x0, y0]] as const;
      pour.setAttribute('d', `M${w / 2},${h - 96} V${y + a[1]} H${a[0]} L${b[0]},${y + b[1]}`);
      length = pour.getTotalLength();
      last = Math.hypot(a[0] - b[0], a[1] - b[1]);
      coffee.setAttribute('y1', String(h - 96));
      coffee.setAttribute('y2', String(y + a[1]));
    }
    const head = length * ease(s, 0, 0.84);
    const tail = (length - last) * ease(s, 0.4, 0.95);
    pour.style.strokeDasharray = `${Math.max(0, head - tail)} ${length * 2}`;
    pour.style.strokeDashoffset = String(-tail);
    pour.style.strokeWidth = String(mix(3.4, 1, ease(s, 0.55, 0.95)));
    pour.style.opacity = String((head > 1 ? 1 : 0) * (1 - ease(s, 0.95, 1) * 0.999));
  });

  // ---- The frame ----
  const dresses = STAGES.map((stage) => {
    const el = document.createElement('div');
    el.className = 'dress';
    el.style.width = `${stage.on.w}px`;
    el.style.height = `${stage.on.h}px`;
    el.innerHTML = stage.dress(song);
    frame.append(el);
    return el;
  });
  const bars = frame.querySelectorAll<HTMLElement>('[data-song]');
  const where = $<HTMLElement>('.where');
  const tabs = where.querySelectorAll('li');
  const modes = where.querySelectorAll('p span');
  const TAB = [0, 1, 2, 2, 1, 0];
  const glow = $<HTMLElement>('.glow');

  const auraEl = $<HTMLCanvasElement>('.aura');
  const see = Object.assign(document.createElement('canvas'), { width: EYE_W, height: EYE_H }).getContext('2d', { willReadFrequently: true })!;
  let aura: Aura | null = null;
  let light: ImageData | null = null;
  let lit = 0;
  let drawnWords = '';
  const reel = film.getContext('2d')!;
  film.width = 1280;
  film.height = 720;

  whileSeen(hold, (now) => {
    const [W, H] = [hold.clientWidth, hold.clientHeight];
    const top = -outer.getBoundingClientRect().top;
    if (!began && top > -H * 0.04) began = now;
    const ms = calm ? 2600 : began ? (now - began) % song.length : 0;
    // A stop, a way, a stop: each stop is stood at for a while.
    const n = STAGES.length;
    const far = clamp(top / (outer.offsetHeight - H)) * (n + SPARE) - LEAD;
    const step = Math.min(n - 1, Math.max(0, Math.floor(far)));
    const t = ease(far - step, LEAVES, ARRIVES);
    const q = step + t;

    const room = H - 72;
    const frameOf = (i: number): Rect & { round: number } => {
      if (i === 0) return { x: 0, y: 0, w: W, h: H, round: 0 };
      const d = STAGES[i - 1]!.on;
      const w = Math.min(W * 0.88, room * 0.88 * (d.w / d.h), d.w * 1.1);
      const h = (w * d.h) / d.w;
      return { x: (W - w) / 2, y: (room - h) / 2 + 6, w, h, round: (d.round * w) / d.w };
    };
    const [a, b] = [frameOf(step), frameOf(Math.min(n, step + 1))];
    const f = between(a, b, t);
    frame.style.width = px(f.w);
    frame.style.height = px(f.h);
    frame.style.transform = `translate(${px(f.x)}, ${px(f.y)})`;
    frame.style.borderRadius = px(mix(a.round, b.round, t));
    frame.style.borderColor = `rgb(241 230 210 / ${(0.4 * ease(q, 0.04, 0.5)).toFixed(3)})`;

    // The cover, all the way through; and the film that comes up in its place.
    const spot = (i: number, w: number): Rect => times(STAGES[Math.max(0, i - 1)]!.plate, w / STAGES[Math.max(0, i - 1)]!.on.w);
    const p = between(spot(step, step ? a.w : b.w), spot(step + 1, b.w), t);
    const moving = ease(q, 3.25, 3.85);
    plate.style.width = px(p.w);
    plate.style.height = px(p.h);
    plate.style.transform = `translate(${px(p.x)}, ${px(p.y)})`;
    const dim = (i: number) => (i ? (STAGES[i - 1]!.dim ?? 1) : 1);
    plate.style.opacity = String(ease(q, 0.7, 1) * mix(dim(step), dim(step + 1), t));
    film.style.opacity = String(moving);

    // What stands round it comes when the frame has stopped, and is gone before it starts.
    dresses.forEach((el, i) => {
      const shown = 1 - ease(Math.abs(q - i - 1), 0.02, 0.24);
      el.style.opacity = String(shown);
      el.style.visibility = shown ? 'visible' : 'hidden';
      el.style.transform = `scale(${f.w / STAGES[i]!.on.w})`;
    });
    for (const i of bars) i.style.transform = `scaleX(${(ms / song.length).toFixed(4)})`;
    const here = Math.min(n, Math.max(1, Math.round(q)));
    where.style.opacity = String(ease(q, 0.55, 0.95));
    tabs.forEach((el, i) => el.toggleAttribute('data-on', i === TAB[here - 1]));
    modes.forEach((el, i) => el.toggleAttribute('data-on', (i === 1) === !!STAGES[here - 1]!.film));

    // ---- The words ----
    const open = q < 0.72;
    const stage = open ? null : STAGES[here - 1]!;
    const [lw, lh] = stage ? [stage.words.w, stage.words.h] : [W, H];
    const k = f.w / (stage ? stage.on.w : W);
    const rest = open ? 1 - ease(q, 0.56, 0.7) : 1 - ease(Math.abs(q - here), 0.03, 0.27);
    // The open page goes into the phone as it is, and only then is set anew for it.
    const x = stage ? stage.words.x * k : 0;
    const y = stage ? stage.words.y * k : (f.h - H * k) / 2;
    words.style.opacity = String(rest * (began ? 1 : 0));
    words.style.width = px(lw * k);
    words.style.height = px(lh * k);
    words.style.transform = `translate(${px(x)}, ${px(y)})`;
    if (rest > 0 && began) {
      const i = song.lines.findLastIndex((l) => l.timeMs <= ms);
      const strip = !!stage?.strip;
      const page = pageOf(i, lw, lh, !stage || !!stage.grand, strip);
      const long = (song.lines[i + 1]?.timeMs ?? song.length) - song.lines[i]!.timeMs;
      const since = calm ? 5000 : ms - song.lines[i]!.timeMs;
      const key = `${i} ${lw} ${lh} ${k.toFixed(4)}`;
      if (drawnWords !== key || since > long - 440) {
        const c = fit(words, lw * k, lh * k, k);
        c.clearRect(0, 0, lw, lh);
        c.translate(0, shift(page, lh, strip));
        drawnWords = drawPage(c, page, null, since, ms, calm ? Infinity : long) ? key : '';
      }
    }

    // ---- The film, and its light ----
    auraEl.style.opacity = String(moving);
    glow.style.opacity = String(moving * 0.5);
    if (moving && (now - lit > 40 || !lit)) {
      const dt = lit ? Math.min(1, (now - lit) / 1000) : 0;
      lit = now;
      reel.setTransform(2, 0, 0, 2, 0, 0);
      // Drunk on the way back: a full cup at the computer, the last of it on the phone.
      brew(reel, calm ? 6 : ms / 1000, 1 - 0.93 * ease(q, 3.9, 6));
      const cols = f.w >= f.h ? 96 : Math.max(24, Math.round((96 * f.w) / f.h));
      const rows = f.w >= f.h ? Math.max(24, Math.round((96 * f.h) / f.w)) : 96;
      if (!aura || aura.cols !== cols || aura.rows !== rows) {
        aura = new Aura(cols, rows, LIGHT);
        auraEl.width = cols;
        auraEl.height = rows;
        light = auraEl.getContext('2d')!.createImageData(cols, rows);
      }
      see.drawImage(film, 0, 0, EYE_W, EYE_H);
      const eye = see.getImageData(0, 0, EYE_W, EYE_H).data;
      aura.look(eye);
      aura.place({ x: (p.x / f.w) * cols, y: (p.y / f.h) * rows, w: (p.w / f.w) * cols, h: (p.h / f.h) * rows });
      aura.ease(dt, 0.7, 1);
      aura.draw(light!.data, calm ? 0 : now / 1000);
      auraEl.getContext('2d')!.putImageData(light!, 0, 0);
      const of = (x0: number) => { const o = (Math.floor(EYE_H / 2) * EYE_W + x0) * 4; return `rgb(${eye[o]} ${eye[o + 1]} ${eye[o + 2]}`; };
      glow.style.background = `radial-gradient(60% 70% at 18% 42%, ${of(1)} / 0.42), transparent), radial-gradient(60% 70% at 82% 46%, ${of(EYE_W - 2)} / 0.42), transparent)`;
    }
  });

  // ---- Where the page may rest: the cover, the open page, and every screen ----
  return () => {
    const y0 = scrollY + outer.getBoundingClientRect().top;
    const long = outer.offsetHeight - hold.clientHeight;
    const at = (far: number) => y0 + clamp((far + LEAD) / (STAGES.length + SPARE)) * long;
    return [
      { from: 0, at: 0, to: 0 },
      { from: y0, at: at(0.08), to: at(LEAVES) },
      ...STAGES.map((_, i) => ({ from: at(i + ARRIVES), at: at(i + 1 + 0.08), to: at(i + 1 + LEAVES) })),
    ];
  };
}
