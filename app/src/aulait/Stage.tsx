import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { FavoriteButton } from '@/components/music/FavoriteButton';
import { TrackMenu } from '@/components/music/TrackMenu';
import { VideoSurface } from '@/components/music/VideoSurface';
import { albumHref } from '@/components/music/links';
import { desktop } from '@/desktop';
import { sizedArtwork, highestArtwork } from '@/lib/artwork';
import { endMs, hasKnownEnd, isGap, line as lyricLine, withInstrumentalGaps, type LyricLine } from '@/lyrics/model';
import { adjustedLyricsSeekTargetSec, useLyricsSettings } from '@/lyrics/settings';
import { useSleepTimer } from '@/playback/sleepTimer';
import { useVersionSwitch, pickedAsVideo } from '@/playback/versionSwitch';
import { Credits, PageLink } from '@/shell/Lcd';
import { albumPageFor } from '@/shell/nowPlayingLinks';
import { MixingLabel } from '@/shell/MixingLabel';
import { QualityBadge } from '@/shell/QualityBadge';
import { UpNext } from '@/shell/UpNext';
import { useScrubber } from '@/shell/useScrubber';
import { VideoQuality } from '@/shell/VideoQuality';
import { convertVersion, getPlayhead, usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { getVideoElement, useHasVideo, useVideo } from '@/state/video';
import { LIGHT, PAPER_ON } from './aura';
import { AuraView } from './AuraView';
import { Btn } from './Btn';
import { LyricCard, type CardOf } from './Card';
import { songClock, useMoment } from './clock';
import { flowQuery, writtenNotes } from './flow';
import { computer } from './computer';
import { Glyph, type GlyphName } from './Glyph';
import { useLook } from './look';
import { Magazine, useSize } from './Magazine';
import { LyricChooser, SleepSheet } from './Sheets';
import { useBars } from './useBars';
import { useStageLyrics, useVersions } from './mv';
import { useSmallCover, useTone } from './tone';

type View = 'words' | 'lines' | 'queue';

/** How long the controls stay lit with nobody near them, while the music plays. */
const AWAKE_MS = 5000;
/** Whether a cover this size can fill a screen without going soft. */
const SHARP_PX = 1000;
/** The name and the controls under the cover, in the OLED look's column. */
const UNDER_SLEEVE = 262;
const DRIFT = [[0, 0], [5, 4], [-4, 6], [-6, -3], [3, -6], [6, 1]] as const;

/** A rest after the last line, where the song plays on long enough without words (InkPlayer.kt's withOutro). */
export function withOutro(lines: LyricLine[], durationMs: number): LyricLine[] {
  const last = lines.at(-1);
  if (!last || isGap(last)) return lines;
  const told = hasKnownEnd(last) && endMs(last) > last.timeMs ? endMs(last) : null;
  const over = (told ?? last.timeMs + Math.min(8000, Math.max(3500, last.text.replace(/\s/g, '').length * 380))) + 1800;
  return durationMs <= 0 || durationMs - over < 6000 ? lines : [...lines, lyricLine(over, '')];
}

/** Whether nobody sings at [ms], with time to get out of the way of the next word; [least] long. */
export function silentAt(lines: LyricLine[] | null, ms: number, least = 0): boolean {
  // No words to make way for: the page is the cover's for the whole song.
  if (!lines) return true;
  const now = lines.findLastIndex((l) => l.timeMs <= ms);
  const here = lines[now];
  if (here && !isGap(here)) return false;
  const next = lines.slice(now + 1).find((l) => !isGap(l))?.timeMs ?? Infinity;
  return next - (here?.timeMs ?? 0) >= least && ms < next - 1350;
}

const clockText = () => {
  const d = new Date();
  return [`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, `${d.getMonth() + 1} 月 ${d.getDate()} 日　週${'日一二三四五六'[d.getDay()]}`] as const;
};
function useDeskClock() {
  const [text, setText] = useState(clockText);
  useEffect(() => {
    const t = setInterval(() => setText((was) => { const now = clockText(); return was[0] === now[0] && was[1] === now[1] ? was : now; }), 1000);
    return () => clearInterval(t);
  }, []);
  return text;
}

/** What is left of the sleep timer, and how much light that leaves. */
function useDusk(): { rest: string | null; dusk: number } {
  const { endsAt, afterTrack } = useSleepTimer();
  const [, tick] = useState(0);
  const on = endsAt !== null || afterTrack;
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(t);
  }, [on]);
  if (endsAt !== null) {
    const left = Math.max(0, endsAt - Date.now());
    return { rest: `${Math.ceil(left / 60_000)} 分鐘後停止`, dusk: 0.12 + 0.88 * Math.min(1, left / 120_000) };
  }
  if (afterTrack) {
    const left = ((usePlayer.getState().nowPlaying?.durationSec ?? 0) - (getPlayhead()?.sec ?? 0)) * 1000;
    return { rest: '播完這首停止', dusk: 0.12 + 0.88 * Math.min(1, Math.max(0, left) / 30_000) };
  }
  return { rest: null, dusk: 1 };
}

function Seek() {
  const { bar, elapsed, remaining, mixLabel, qualityLabel, handlers } = useScrubber(false);
  return (
    <div>
      <div className="group flex h-4 cursor-pointer touch-none items-center" {...handlers}>
        <div className="h-[1.4px] flex-1 overflow-hidden bg-(--au-paper)/25 transition-[height] group-hover:h-[3px]">
          <div ref={bar} className="size-full origin-left bg-(--au-paper) [transform:scaleX(0)]" />
        </div>
      </div>
      <div className="relative mt-1 flex justify-between type-[400_12px/16px] tabular-nums opacity-60">
        <span ref={elapsed} />
        <span ref={qualityLabel} className="absolute inset-x-0 flex justify-center"><QualityBadge preserveDuringMix /></span>
        <MixingLabel labelRef={mixLabel} className="absolute inset-x-0 flex justify-center" />
        <span ref={remaining} />
      </div>
    </div>
  );
}

function Transport() {
  const playing = usePlayer((s) => s.status === 'playing');
  const loading = usePlayer((s) => s.status === 'loading' || s.status === 'buffering');
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const { togglePlay, next, previous, toggleShuffle, cycleRepeat } = usePlayer.getState();
  return (
    <div className="flex items-center justify-between">
      <Btn glyph="shuffle" label="隨機播放" on={shuffle} onClick={toggleShuffle} />
      <Btn glyph="previous" label="上一首" size={28} onClick={previous} />
      <button type="button" className="grid size-17 place-items-center rounded-full border border-(--au-paper)/30 transition-colors hover:border-(--au-paper)" aria-label={playing ? '暫停' : '播放'} onClick={togglePlay}>
        <Glyph name={playing || loading ? 'pause' : 'play'} size={30} className={loading ? 'animate-pulse opacity-50' : ''} />
      </button>
      <Btn glyph="next" label="下一首" size={28} onClick={next} />
      <Btn glyph={repeat === 'one' ? 'repeatOne' : 'repeat'} label={repeat === 'one' ? '單曲循環' : '循環播放'} on={repeat !== 'off'} onClick={cycleRepeat} />
    </div>
  );
}

/** From the song to its video and back, at the same moment; only where there is one to go to. */
function OtherCut({ video, known, videoId }: { video: boolean; known: boolean; videoId: string }) {
  const busy = useVersionSwitch((s) => s.switching !== null);
  const missing = useVersionSwitch((s) => s.missing.includes(videoId));
  const mode = usePlayer((s) => s.mvMode);
  // No video of this one, but the songs after it are still to be shown as theirs: the way out stays.
  // Out of the pictures is always open; into them, where there are some.
  if (!video && mode && (!known || missing)) return <Btn glyph="note" label="之後都播歌曲版" onClick={() => usePlayer.getState().setMvMode(false)} />;
  if (!(video && mode) && (!known || missing)) return null;
  const seen = video && mode;
  return <span className={busy ? 'animate-pulse' : undefined}><Btn glyph={seen ? 'note' : 'video'} label={busy ? '切換中' : seen ? '換成歌曲版' : '看 MV'} disabled={busy} onClick={() => void convertVersion()} /></span>;
}

function Volume() {
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const { setVolume, toggleMute } = usePlayer.getState();
  const shown = muted ? 0 : volume;
  return (
    <div className="flex flex-1 items-center gap-1">
      <Btn glyph={shown === 0 ? 'mute' : shown < 0.5 ? 'volumeLow' : 'volume'} label={muted ? '取消靜音' : '靜音'} onClick={toggleMute} size={20} />
      <input className="au-line max-w-44" type="range" min={0} max={1} step={0.01} value={shown} aria-label="音量" style={{ '--v': shown } as Style} onChange={(e) => setVolume(Number(e.target.value))} />
    </div>
  );
}

/** All the lines, one under the other; the one being sung in the middle. */
function Lines({ lines, notes, timed, grand, onHold }: { lines: LyricLine[]; notes: string[] | null; timed: boolean; grand: boolean; onHold: (i: number) => void }) {
  const at = useMoment((ms) => (timed ? lines.findLastIndex((l) => l.timeMs <= ms) : -1), [lines, timed]);
  const list = useRef<HTMLDivElement>(null);
  const held = useRef(0);
  useEffect(() => {
    // Left where it is while somebody is reading it.
    if (at < 0 || Date.now() - held.current < 4000) return;
    const row = list.current?.children[at] as HTMLElement | undefined;
    if (row) list.current!.scrollTo({ top: row.offsetTop - list.current!.clientHeight * 0.36, behavior: 'smooth' });
  }, [at]);
  return (
    <div ref={list} className="au-list au-serif relative size-full overflow-y-auto px-[5%] pt-[24vh] pb-[50vh]" onWheel={() => { held.current = Date.now(); }}>
      {lines.map((l, i) => (
        <button
          key={i}
          type="button"
          disabled={isGap(l)}
          className="block w-full py-2.5 text-start transition-opacity duration-400"
          style={{ opacity: !timed || i === at ? 1 : i < at ? 0.3 : 0.46, fontSize: grand ? 32 : 25, lineHeight: 1.5, fontWeight: i === at ? 600 : 300 }}
          onClick={() => timed && usePlayer.getState().seek(adjustedLyricsSeekTargetSec(l.timeMs, useLyricsSettings.getState().offsetMs))}
          onContextMenu={(e) => { e.preventDefault(); onHold(i); }}
        >
          {isGap(l) ? '·' : l.text}
          {notes?.[i] && <span className="block text-[0.62em] leading-normal font-light opacity-66">{notes[i]}</span>}
        </button>
      ))}
    </div>
  );
}

/** Two pictures at most: the one that is, and the one it is coming over. */
function Art({ url, onSharp }: { url: string | null; onSharp: (sharp: boolean) => void }) {
  const [stack, setStack] = useState<string[]>(url ? [url] : []);
  useEffect(() => {
    if (!url) return setStack([]);
    let live = true;
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    image.src = highestArtwork(url);
    const done = (sharp: boolean) => { if (live) { onSharp(sharp); setStack((was) => (was.at(-1) === url ? was : [...was.slice(-1), url])); } };
    image.decode().then(() => done(Math.min(image.naturalWidth, image.naturalHeight) >= SHARP_PX), () => done(false));
    return () => { live = false; };
  }, [url]);
  return stack.map((u, i) => (
    <span key={u} className="contents">
      {i === 0 && stack.length === 1 && <img src={sizedArtwork(u, 60)} alt="" referrerPolicy="no-referrer" />}
      <img className={i > 0 ? 'au-new' : ''} src={highestArtwork(u)} alt="" referrerPolicy="no-referrer" />
    </span>
  ));
}

interface Rect { x: number; y: number; w: number; h: number }
type Style = CSSProperties & Record<`--${string}`, string | number>;
const rectStyle = (r: Rect): CSSProperties => ({ left: r.x, top: r.y, width: r.w, height: r.h });

/**
 * The playing page: ink on black, or the inside of a record sleeve, on paper of
 * the cover's own colour. Left alone, either puts everything away but the words;
 * where nobody sings for a while the cover has the page, whole, and is home
 * again before the next word.
 *
 * A music video is a cover that moves. It stands where the cover stood, always
 * on black, for it is the light in the room: the page takes its colour from it.
 */
export function Stage() {
  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const track = usePlayer((s) => { const e = s.queue[s.index]?.track; return e && e.videoId === s.nowPlaying?.videoId ? e : null; });
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const phase = useUi((s) => s.fullScreenPhase);
  const modal = useUi((s) => s.modalDepth > 0);
  const volumeToken = useUi((s) => s.volumeRevealToken);
  const { setFullScreen, setFullScreenPhase, finishCloseFullScreen } = useUi.getState();
  const sleeve = useLook((s) => s.sleeve);
  const wantNotes = useLook((s) => s.notes);
  const setLook = useLook((s) => s.set);
  const [root, W, H] = useSize<HTMLDivElement>();
  const film = useHasVideo(nowPlaying?.videoId);
  const crop = useBars(film, nowPlaying?.videoId ?? '');
  const framed = useVideo((s) => s.aspect || 16 / 9);
  // The shape of what is on it, without the black it may have come in.
  const shape = Math.min(2.8, Math.max(0.5, (framed * (1 - crop.x * 2)) / (1 - crop.y * 2)));
  const oled = !sleeve || film;
  const plate = useRef<HTMLDivElement>(null);
  // Twice on a film and it has the whole screen to itself.
  const [filled, setFilled] = useState(false);
  useEffect(() => { if (!film) setFilled(false); }, [film]);
  const { pathname } = useLocation();
  const openedAt = useRef(pathname);

  const [view, setView] = useState<View>('words');
  const [card, setCard] = useState<CardOf | null>(null);
  const [sheet, setSheet] = useState<'sleep' | 'choose' | null>(null);
  const [menu, setMenu] = useState(false);
  const [windowFull, setWindowFull] = useState(false);
  const entered = useRef(false);

  // ---- Coming and going ----
  useEffect(() => { if (phase === 'opening') setFullScreenPhase('open'); }, [phase, setFullScreenPhase]);
  useEffect(() => {
    if (phase !== 'closing') return;
    const t = setTimeout(finishCloseFullScreen, 430);
    return () => clearTimeout(t);
  }, [phase, finishCloseFullScreen]);
  useEffect(() => { if (!nowPlaying) finishCloseFullScreen(); }, [nowPlaying, finishCloseFullScreen]);
  useEffect(() => { if (pathname !== openedAt.current) setFullScreen(false); }, [pathname, setFullScreen]);
  useEffect(() => {
    const win = desktop?.window;
    if (win) {
      void win.state().then((s) => setWindowFull(s.fullscreen));
      return win.onStateChange?.((s) => setWindowFull(s.fullscreen));
    }
    const read = () => setWindowFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', read);
    return () => document.removeEventListener('fullscreenchange', read);
  }, []);
  const fillScreen = (on: boolean) => {
    if (on) entered.current = true;
    if (desktop?.window) void desktop.window.setFullScreen(on);
    else if (on) void document.documentElement.requestFullscreen().catch(() => undefined);
    else if (document.fullscreenElement) void document.exitFullscreen();
  };
  useEffect(() => () => { if (entered.current) fillScreen(false); }, []);
  useEffect(() => { if (phase === 'closing' && entered.current) { entered.current = false; fillScreen(false); } }, [phase]);

  // ---- Left alone ----
  const over = card !== null || sheet !== null || modal || menu;
  const reading = view === 'queue';
  const [awake, setAwake] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const at = useRef<[number, number]>([0, 0]);
  const settledFor = useRef({ playing, over, reading });
  settledFor.current = { playing, over, reading };
  const wake = () => {
    setAwake(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { const s = settledFor.current; if (s.playing && !s.over && !s.reading) setAwake(false); }, AWAKE_MS);
  };
  useEffect(() => { wake(); return () => { if (timer.current) clearTimeout(timer.current); }; }, [playing, over, reading, view, volumeToken]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (card || sheet)) { e.stopPropagation(); setCard(null); setSheet(null); return; }
      if (e.key === 'Escape' && filled && !modal) { e.stopPropagation(); setFilled(false); return; }
      wake();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [card, sheet, filled, modal]);
  const alone = !awake;
  // The words leave the page before it is laid out anew, and come back once it is.
  const [bare, setBare] = useState(false);
  useEffect(() => { const t = setTimeout(() => setBare(alone), 280); return () => clearTimeout(t); }, [alone]);
  useEffect(() => {
    computer.keepAwake(alone && playing);
    return () => computer.keepAwake(false);
  }, [alone, playing]);
  // Left alone it sinks to a night light, and never holds quite still: no pixel is asked to burn all night.
  const dims = useLook((s) => s.dims);
  const [deep, setDeep] = useState(false);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!alone || !oled || !dims) return setDeep(false);
    const t = setTimeout(() => setDeep(true), 30_000);
    return () => clearTimeout(t);
  }, [alone, oled, dims]);
  useEffect(() => { const t = setInterval(() => setStep((n) => n + 1), 55_000); return () => clearInterval(t); }, []);

  // ---- The words ----
  const versions = useVersions(track);
  const { lyrics, isLoading } = useStageLyrics(track, versions, nowPlaying?.durationSec ?? 0);
  const durationMs = (nowPlaying?.durationSec ?? 0) * 1000;
  const lines = useMemo(() => (lyrics?.lines.length ? (lyrics.synced && !lyrics.lines.some(isGap) ? withInstrumentalGaps(lyrics.lines) : lyrics.lines) : null), [lyrics]);
  const timed = !!lyrics?.synced;
  const staged = useMemo(() => (lines && timed ? withOutro(lines, durationMs) : null), [lines, timed, durationMs]);
  const [notes, setNotes] = useState<string[] | null>(null);
  useEffect(() => {
    setNotes(null);
    if (!wantNotes || !lines || !timed || !nowPlaying) return;
    let live = true;
    void writtenNotes(nowPlaying.videoId, flowQuery(nowPlaying.title, nowPlaying.artist, durationMs, track?.album?.name ?? null), lines).then((n) => { if (live) setNotes(n); });
    return () => { live = false; };
  }, [lines, timed, wantNotes, nowPlaying?.videoId]);
  const lull = useMoment((ms) => silentAt(staged, ms, 5500), [staged]);
  const clear = useMoment((ms) => silentAt(staged, ms), [staged]);
  // A record just put on is shown before it is listened to.
  const [arriving, setArriving] = useState(false);
  const last = useRef(nowPlaying?.videoId);
  useEffect(() => {
    if (last.current === nowPlaying?.videoId) return;
    last.current = nowPlaying?.videoId;
    setArriving(true);
    const t = setTimeout(() => setArriving(false), 4200);
    return () => clearTimeout(t);
  }, [nowPlaying?.videoId]);
  const nameOnly = useMemo(() => [lyricLine(0, nowPlaying?.title ?? '')], [nowPlaying?.title]);

  const tone = useTone(nowPlaying?.artworkUrl ?? null);
  const paper = useSmallCover(nowPlaying?.artworkUrl ?? null);
  const ground = useMemo(() => PAPER_ON(tone.ink), [tone]);
  const [sharp, setSharp] = useState(false);
  const [time, date] = useDeskClock();
  const { rest, dusk } = useDusk();
  if (!nowPlaying) return null;
  const { videoId, title, artist, artworkUrl } = nowPlaying;
  const album = track?.album ?? null;
  const keep = (i: number) => { const l = lines?.[i]; if (lines && l && !isGap(l)) setCard({ lines, index: i, track, id: videoId, title, artist, artworkUrl }); };

  // ---- Where the cover lives ----
  const wide = W > H * 1.05;
  const open = !film && alone && (lull || (arriving && clear)) && view !== 'queue';
  const tucked = !film && !wide && !alone && view !== 'words';
  const margin = Math.min(120, Math.max(24, W * 0.055));
  const side = wide ? Math.min(H * 0.62, W * 0.38) : tucked ? 84 : Math.min(W * 0.74, H * 0.4);
  const middle = wide ? H * 0.6 : W * 0.76;
  const full = open && !oled && sharp;
  // Opened out it is all there, edge to edge one way; the other way goes on in its own colours.
  const whole: Rect = wide ? { x: 0, y: 0, w: H, h: H } : { x: 0, y: Math.max(0, (H - W) * 0.34), w: W, h: W };
  const centre: Rect = { x: (W - middle) / 2, y: (H - middle - 92) / 2, w: middle, h: middle };
  // Read from across a room: it grows with the screen.
  const small = Math.round(Math.min(120, Math.max(48, Math.min(H * 0.078, W * 0.09))));
  const caption = Math.min(34, Math.max(18, small * 0.32));
  // OLED, somebody there: cover, name and controls are one column in the middle of the left half.
  const room = Math.max(120, H - UNDER_SLEEVE - 112);
  const plateW = film ? Math.min(room * shape, W * 0.47) : Math.min(room, W * 0.33, 620);
  const plateH = film ? plateW / shape : plateW;
  const column = Math.max(plateW, 340);
  const columnX = margin;
  const columnY = Math.max(52, (H - plateH - UNDER_SLEEVE) / 2);
  let home: Rect;
  if (!oled) home = wide ? { x: margin, y: Math.max(48, (H - side - 76) / 2), w: side, h: side } : tucked ? { x: 24, y: 56, w: 84, h: 84 } : { x: (W - side) / 2, y: 64, w: side, h: side };
  else if (film) {
    if (wide && alone) { const w = Math.min(W * 0.66, H * 0.66 * shape); home = { x: (W - w) / 2, y: Math.max(48, H * 0.062), w, h: w / shape }; }
    else if (wide) home = { x: columnX, y: columnY, w: plateW, h: plateH };
    else { const h = Math.min(W / shape, H * 0.5); home = { x: (W - h * shape) / 2, y: alone ? H * 0.12 : 56, w: h * shape, h }; }
  } else if (alone) home = { x: margin, y: H - 24 - small, w: small, h: small };
  else if (wide) home = { x: columnX, y: columnY, w: plateW, h: plateH };
  else home = { x: margin, y: 64, w: 72, h: 72 };
  const cover = filled ? { x: (W - Math.min(W, H * shape)) / 2, y: (H - Math.min(H, W / shape)) / 2, w: Math.min(W, H * shape), h: Math.min(H, W / shape) } : full ? whole : open ? centre : home;
  // Coming up from the foot of the page it passes where the controls go, so they wait for it.
  const rising = oled && wide && !alone && !filled;
  const move = open ? '1.9s var(--au-glide) 0.35s' : film ? (awake ? '0.8s var(--au-glide)' : '1.5s var(--au-glide)') : rising ? '0.8s var(--au-glide)' : '1.2s var(--au-glide)';

  // Where the words have room: beside the cover, or under it.
  // A film's words go under it, unless there is a side to put them at.
  const under: CSSProperties = { left: 0, right: 0, top: home.y + home.h + (alone ? H * 0.012 : 88), bottom: alone ? 22 : 232 };
  const strip = film && wide && bare;
  const wordsAt: CSSProperties = film && (bare || !wide) ? under : oled
    ? bare
      ? { left: 0, right: 0, top: 16, bottom: small + 40 }
      : wide ? { left: columnX + column + W * 0.03, right: margin * 0.4, top: 52, bottom: 52 } : { left: 0, right: 0, top: 156, bottom: 236 }
    : wide
      ? { left: margin + side + W * 0.035, right: margin * 0.5, top: 48, bottom: bare ? 32 : 216 }
      : { left: 0, right: 0, top: home.y + home.h + (tucked ? 16 : 84), bottom: bare ? 24 : 226 };
  const controlsAt: CSSProperties = filled ? { left: 28, right: 28, bottom: 28 } : oled && wide
    ? { left: columnX, width: column, top: columnY + plateH + 92 }
    : wide ? { left: margin + side + W * 0.035, right: margin, bottom: 32 } : { left: 28, right: 28, bottom: 24 };

  const words = (grand: boolean): ReactNode =>
    view === 'lines' && lines && !strip ? (
      <Lines lines={lines} notes={notes} timed={timed} grand={grand} onHold={keep} />
    ) : staged ? (
      <Magazine lines={staged} notes={notes} track={videoId} grand={grand && !strip} strip={strip} centred={oled && !strip} />
    ) : lines && !timed ? (
      <Lines lines={lines} notes={null} timed={false} grand={grand} onHold={keep} />
    ) : isLoading ? null : (
      <Magazine key={videoId} lines={nameOnly} notes={null} track={`title:${videoId}`} grand={grand && !strip} strip={strip} centred={oled && !strip} still />
    );
  const name = (size: number, align: 'start' | 'center' | 'end' = 'start', rows = 1) => (
    <div className="min-w-0" style={{ textAlign: align }}>
      <div className="au-serif font-semibold" style={{ fontSize: size, lineHeight: 1.36, display: '-webkit-box', WebkitLineClamp: rows, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{title}</div>
      <div className="truncate opacity-66" style={{ fontSize: size * 0.45 + 5, lineHeight: 1.5 }}>{artist}</div>
    </div>
  );
  const drift = oled ? DRIFT[step % DRIFT.length]! : [0, 0];

  return (
    <div
      ref={root}
      className={`au-stage fixed inset-0 z-[calc(var(--z-contextual-menus)-2)] overflow-hidden select-none${alone ? ' cursor-none' : ''}`}
      style={{ '--au-base': tone.base, '--au-glow': tone.glow, '--au-deep': tone.deep, background: '#000' } as Style}
      role="dialog"
      aria-modal="true"
      aria-label="播放中"
      data-full-screen
      data-closing={phase === 'closing' || undefined}
      onPointerMove={(e) => {
        // A mouse that is knocked is not a mouse that is moved.
        if (alone && Math.hypot(e.clientX - at.current[0], e.clientY - at.current[1]) < 6) return;
        at.current = [e.clientX, e.clientY];
        wake();
      }}
      onPointerDown={wake}
      onWheel={alone ? wake : undefined}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="au-fade absolute inset-0" style={{ opacity: (alone ? dusk : Math.max(dusk, 0.6)) * (deep ? 0.66 : 1), '--au-t': deep ? '3s' : '0.9s', transform: `translate(${drift[0]}px, ${drift[1]}px)`, transitionProperty: 'opacity, transform', transitionDuration: '0.9s, 5s' } as Style}>
        {!oled && W > 0 && (
          <div className="absolute inset-0" style={{ background: `radial-gradient(${Math.max(W, H) * 0.95}px circle at ${home.x + home.w / 2}px ${home.y + home.h / 2}px, var(--au-glow), var(--au-base) 42%, var(--au-deep))` }} />
        )}

        {/* ---- Colour, let out of whichever picture has the page ---- */}
        {W > 0 && !oled && <AuraView host={plate} picture={() => paper.current} live={false} still={false} manner={ground} mark={artworkUrl ?? ''} shown={full} />}
        {W > 0 && film && <AuraView host={plate} picture={() => { const v = getVideoElement(); return v.readyState >= 2 && v.videoWidth ? v : null; }} crop={crop} live still={!playing} manner={LIGHT} mark={videoId} shown={!filled} />}

        {W > 0 && (
          <div className="au-fade absolute" style={{ ...wordsAt, opacity: open || filled || bare !== alone ? 0 : 1, pointerEvents: open ? 'none' : undefined, '--au-t': open ? '0.6s' : bare !== alone ? '0.26s' : '0.8s', '--au-d': open || bare !== alone ? '0s' : '0.2s' } as Style}
            onContextMenu={(e) => { if (view === 'words' && staged && lines) { e.preventDefault(); keep(lines.findLastIndex((l) => l.timeMs <= songClock.ms)); } }}>
            {view === 'queue' && !alone
              ? <div className="mx-auto h-full max-w-[620px] overflow-y-auto pr-2 [mask-image:linear-gradient(180deg,#000_calc(100%-60px),transparent)]"><UpNext /></div>
              : <div key={`${bare}${view}${oled}`} className="size-full animate-fade-in">{words(bare)}</div>}
          </div>
        )}

        {/* ---- The cover: one thing all the way through ---- */}
        {W > 0 && (
          <div
            ref={plate}
            className="au-cover"
            style={{ ...rectStyle(cover), transition: `left ${move}, top ${move}, width ${move}, height ${move}, opacity 1s`, opacity: dims && oled && alone && !open && !film ? 0.62 : 1, boxShadow: oled || full ? 'none' : '0 18px 60px rgb(0 0 0 / 0.42)', background: film ? '#000' : 'var(--au-base)' }}
            onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (!film) setLook({ sleeve: !sleeve }); }}
            onDoubleClick={() => { if (film) setFilled(!filled); }}
            title={alone ? undefined : film ? '點兩下放大到滿版' : '按右鍵切換純黑／唱片內頁'}
          >
            <div className={`absolute inset-0${open && !full && playing ? ' au-breath' : ''}`}>
              <Art url={artworkUrl} onSharp={setSharp} />
            </div>
            {film && (
              <div className="absolute" style={{ margin: -1, inset: `${(-crop.y / (1 - crop.y * 2)) * 100}% ${(-crop.x / (1 - crop.x * 2)) * 100}%`, transition: `inset ${move}` }}>
                <VideoSurface fit="cover" className="absolute inset-0 animate-fade-in bg-black" />
              </div>
            )}
          </div>
        )}

        {/* ---- Its name, at home ---- */}
        <div
          key={oled ? `name${alone}${film}` : 'name'}
          className="au-fade absolute flex items-center gap-2"
          style={{
            animation: oled ? 'au-in 0.5s ease 0.6s both' : undefined,
            ...(film ? alone ? { left: margin, top: 12, height: 30, maxWidth: '60%' } : wide ? { left: columnX, top: columnY + plateH + 16, width: column } : { left: 28, right: 28, top: home.y + home.h + 14 }
              : oled
              ? alone ? { left: home.x + small + small * 0.24, top: home.y, height: small, maxWidth: '50%' } : wide ? { left: columnX, top: columnY + plateH + 16, width: column } : { left: home.x + home.w + 20, top: home.y, height: home.h, width: W - home.x - home.w - 44 }
              : tucked ? { left: 126, top: 62, right: 24 } : { left: home.x, top: home.y + home.h + 16, width: home.w }),
            opacity: open || filled ? 0 : dims && oled && alone ? 0.55 : 1, pointerEvents: filled ? 'none' : undefined, '--au-t': open ? '0.3s' : '1s', '--au-d': open ? '0s' : '0.5s',
          } as Style}
        >
          {film && alone ? <div className="flex min-w-0 items-baseline gap-3"><span className="au-serif truncate text-[16px] font-semibold">{title}</span><span className="truncate text-[13px] opacity-70">{artist}</span></div> : oled && alone ? <div className="min-w-0"><div className="au-serif truncate font-semibold" style={{ fontSize: caption, lineHeight: 1.36 }}>{title}</div><div className="truncate opacity-70" style={{ fontSize: caption * 0.68, lineHeight: 1.5 }}>{artist}</div></div> : (
            <div className="min-w-0 flex-1">
              <PageLink title={title} className="au-serif block max-w-full truncate text-[23px] leading-[1.4] font-semibold hover:underline" href={albumHref(album?.id ?? null)} resolve={() => albumPageFor(videoId, album, [title, artist].filter(Boolean).join(' '))}>{title}</PageLink>
              <div className="truncate type-[400_15px/22px] opacity-66"><Credits videoId={videoId} line={artist} artists={track?.artists ?? []} className="hover:underline" /></div>
            </div>
          )}
          {!(oled && alone) && (
            <div className="au-fade flex flex-none" style={{ opacity: alone ? 0 : 1, pointerEvents: alone ? 'none' : undefined }} onClick={() => setMenu(true)} onPointerLeave={() => setMenu(false)}>
              <FavoriteButton videoId={videoId} className="au-btn" size={20} />
              {track && <TrackMenu track={track} className="au-btn" placement="above-end" variant="now-playing" />}
            </div>
          )}
        </div>

        {/* ---- Its name, with the page to itself ---- */}
        <div
          className="au-fade pointer-events-none absolute flex"
          style={{ ...(full ? wide ? { left: whole.w + W * 0.045, right: margin, bottom: H * 0.13 } : { left: 28, right: 28, top: whole.y + whole.h + 28 } : { left: 40, right: 40, top: centre.y + centre.h + 24, justifyContent: 'center' }), opacity: open ? 1 : 0, '--au-t': open ? '0.7s' : '0.25s', '--au-d': open ? '1.9s' : '0s' } as Style}
        >
          <div style={{ maxWidth: full ? '100%' : '64%' }}>{full ? name(Math.min(46, Math.max(28, (wide ? W - whole.w : W) * 0.055)), 'start', 3) : name(27, 'center', 2)}</div>
        </div>

        {/* ---- What is left on when all else is out ---- */}
        <div className="au-fade au-serif pointer-events-none absolute flex gap-5 font-light" style={{ right: margin, ...(film ? { top: 14 } : oled ? { bottom: 24, height: small, alignItems: 'center' } : { top: 22 }), fontSize: oled && !film ? caption * 0.86 : 16, opacity: alone && !filled ? (full ? 0.8 : 0.55) : 0, '--au-t': alone ? '1.2s' : '0.2s' } as Style}>
          {rest && <span>{rest}</span>}<span>{date}</span><span>{time}</span>
        </div>

        {/* ---- Things to press ---- */}
        {filled && <div className="au-fade pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-linear-to-t from-black/85 to-transparent" style={{ opacity: alone ? 0 : 1 }} />}
        <div className="au-fade absolute" style={{ ...controlsAt, opacity: alone ? 0 : 1, pointerEvents: alone ? 'none' : undefined, '--au-t': alone ? (oled && wide ? '0.3s' : '1.2s') : '0.3s', '--au-d': rising ? '0.5s' : '0s' } as Style} inert={alone}>
          <div className="mx-auto" style={{ maxWidth: oled && wide && !filled ? undefined : 620 }}>
            <Seek />
            <div className="mx-auto mt-3 max-w-[380px]"><Transport /></div>
            <div className="mt-3 flex items-center">
              <Volume />
              <OtherCut video={versions?.isVideo ?? film} known={film || !!versions?.official || !!versions?.isVideo || pickedAsVideo(videoId)} videoId={videoId} />
              <Btn glyph="lyrics" label="整頁歌詞" on={view === 'lines'} disabled={!lines} onClick={() => setView(view === 'lines' ? 'words' : 'lines')} />
              <Btn glyph="queue" label="待播清單" on={view === 'queue'} onClick={() => setView(view === 'queue' ? 'words' : 'queue')} />
              <Btn glyph="swap" label="挑選歌詞" onClick={() => setSheet('choose')} />
              <Btn glyph="card" label="歌詞卡片" disabled={!lines} onClick={() => lines && keep(Math.max(lines.findIndex((l) => !isGap(l)), timed ? lines.findLastIndex((l) => l.timeMs <= songClock.ms && !isGap(l)) : 0))} />
              <Btn glyph="moon" label="睡前模式" on={rest !== null} onClick={() => setSheet('sleep')} />
            </div>
          </div>
        </div>
        <div className="au-fade absolute inset-x-4 top-3 flex justify-between" style={{ opacity: alone ? 0 : 1, pointerEvents: alone ? 'none' : undefined }} inert={alone}>
          <button type="button" className="au-btn" aria-label="收起" onClick={() => setFullScreen(false)}><Glyph name="down" /></button>
          <div className="flex pr-1" style={{ WebkitAppRegion: 'no-drag' } as Style}>
            {film
              ? <span className="au-quality"><VideoQuality /></span>
              : <button type="button" className="au-btn" title={sleeve ? '換成純黑' : '換成唱片內頁'} aria-label={sleeve ? '換成純黑' : '換成唱片內頁'} onClick={() => setLook({ sleeve: !sleeve })}><Glyph name="sleeve" /></button>}
            <button type="button" className="au-btn" title={windowFull ? '離開全螢幕' : '全螢幕'} aria-label={windowFull ? '離開全螢幕' : '全螢幕'} onClick={() => fillScreen(!windowFull)}><Glyph name={windowFull ? 'shrink' : 'expand'} /></button>
          </div>
        </div>
      </div>

      {sheet === 'sleep' && <SleepSheet onClose={() => setSheet(null)} />}
      {sheet === 'choose' && <LyricChooser videoId={videoId} query={flowQuery(title, artist, durationMs, album?.name ?? null)} onClose={() => setSheet(null)} />}
      {card && <LyricCard card={card} onClose={() => setCard(null)} />}
    </div>
  );
}
