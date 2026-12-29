import { useEffect, useRef, useState } from 'react';
import {
  BackwardIcon,
  ForwardIcon,
  LyricsActiveIcon,
  LyricsIcon,
  PlayPauseIcon,
  RepeatIcon,
  RepeatOneIcon,
  ShuffleIcon,
  UpNextIcon,
} from '@/components/icons/Transport';
import { FavoriteButton } from '@/components/music/FavoriteButton';
import { PillLoader } from '@/components/PillLoader';
import { TrackMenu } from '@/components/music/TrackMenu';
import { highestArtwork } from '@/lib/artwork';
import { meshPalette } from '@/lib/meshPalette';
import { usePlayer } from '@/state/player';
import { DevicesButton } from '@/connect/DevicesButton';
import { useUi } from '@/state/ui';
import { preloadFullScreenPlayer } from './fullScreenLoader';
import { Lcd } from './Lcd';
import { warmMeshBackdrop } from './MeshBackdrop';
import { applyPlayerBarMixStyle, prefersReducedMotion, subscribeMixFrame } from './mixSync';
import { fadeForVolume, VOLUME_LEAVE_GRACE_MS, VolumeControl } from './VolumeControl';
import { useVersionSwitching } from './VersionSheen';

const control = 'grid place-items-center rounded-[6px] transition-colors disabled:opacity-40';
// Shuffle and repeat: secondary, and white/primary when active (never red key colour).
const toggle = `${control} size-7 text-secondary hover:text-primary aria-pressed:bg-quinary aria-pressed:text-primary`;
const transport = `${control} size-7 text-primary`;
const actionBase =
  'grid h-7 w-6 place-items-center rounded-[6px] text-secondary transition-colors hover:text-primary aria-pressed:text-primary';
const action = `${actionBase} aria-pressed:bg-quinary`;
// The actions the volume level slides in over: they fade out while it's open.
const fading = `${action} ${fadeForVolume}`;
const fadingFavorite = `${actionBase} ${fadeForVolume}`;

/** The floating glass player pill (report ┬º1). */
export function PlayerBar() {
  const sidePanel = useUi((s) => s.sidePanel);
  const toggleSidePanel = useUi((s) => s.toggleSidePanel);
  const fullScreenPhase = useUi((s) => s.fullScreenPhase);
  const setFullScreen = useUi((s) => s.setFullScreen);
  // While a phone plays (BitChord Connect) the store mirrors it, so this is the phone's track then.
  const hasTrack = usePlayer((s) => s.nowPlaying !== null);
  const videoId = usePlayer((s) => s.nowPlaying?.videoId ?? null);
  const artworkUrl = usePlayer((s) => s.nowPlaying?.artworkUrl ?? null);
  // The queue's entry for what's playing: the track menu needs the full track.
  const track = usePlayer((s) => {
    const entry = s.queue[s.index]?.track;
    return entry && entry.videoId === s.nowPlaying?.videoId ? entry : null;
  });
  const playing = usePlayer((s) => s.status === 'playing');
  const statusLoading = usePlayer((s) => s.status === 'loading' || s.status === 'buffering');
  const { switching } = useVersionSwitching();
  const loading = statusLoading || switching;
  const hasNext = usePlayer((s) => s.index + 1 < s.queue.length || s.repeat !== 'off' || (s.autoplay && s.index >= 0));
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const prevPulse = usePlayer((s) => s.prevPulse);
  const nextPulse = usePlayer((s) => s.nextPulse);
  const { togglePlay, next, previous, toggleShuffle, cycleRepeat } = usePlayer.getState();
  const volumeRevealToken = useUi((s) => s.volumeRevealToken);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [shufflePulse, setShufflePulse] = useState(0);
  const [repeatPulse, setRepeatPulse] = useState(0);
  const [catching, setCatching] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [contentHidden, setContentHidden] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const volumeHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealRafRef = useRef<number>(0);
  const pillMixRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const overlay = pillMixRef.current;
    if (!overlay) return;
    const reduced = prefersReducedMotion();
    const visible = !hidden && !contentHidden && hasTrack;
    return subscribeMixFrame((frame) => {
      applyPlayerBarMixStyle(overlay, frame, visible, reduced);
    });
  }, [hidden, contentHidden, hasTrack]);

  useEffect(() => {
    if (!volumeRevealToken) return;
    setVolumeOpen(true);
    if (volumeHideTimerRef.current) clearTimeout(volumeHideTimerRef.current);
    volumeHideTimerRef.current = setTimeout(() => {
      volumeHideTimerRef.current = null;
      setVolumeOpen(false);
    }, 1400);
  }, [volumeRevealToken]);

  useEffect(() => () => {
    if (volumeHideTimerRef.current) clearTimeout(volumeHideTimerRef.current);
  }, []);

  const warmFullScreenAssets = () => {
    if (!hasTrack) return;
    void preloadFullScreenPlayer();
    warmMeshBackdrop(artworkUrl);
    if (!artworkUrl) return;
    void meshPalette(artworkUrl)
      .then(() => warmMeshBackdrop(artworkUrl))
      .catch(() => undefined);
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.src = highestArtwork(artworkUrl);
    void img.decode().catch(() => undefined);
  };

  // Defer heavy 1200px decode + WebGL shader pre-warm until full-screen is open/opening or the pill is hovered.
  useEffect(() => {
    if (!hasTrack || fullScreenPhase === 'closed') return;
    warmFullScreenAssets();
  }, [hasTrack, artworkUrl, fullScreenPhase]);

  // Hide the pill while the full-screen overlay covers it, then reveal it as the close morph lands.
  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    cancelAnimationFrame(revealRafRef.current);

    if (fullScreenPhase === 'opening') {
      setCatching(false);
      setContentHidden(true);
    } else if (fullScreenPhase === 'open') {
      setCatching(false);
      setContentHidden(true);
      setHidden(true);
    } else if (fullScreenPhase === 'closing') {
      setContentHidden(true);
      timerRef.current = setTimeout(() => {
        setHidden(false);
        setCatching(true);
        revealRafRef.current = requestAnimationFrame(() => {
          setContentHidden(false);
        });
      }, 280);
    } else if (fullScreenPhase === 'closed') {
      setHidden(false);
      setContentHidden(false);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      cancelAnimationFrame(revealRafRef.current);
    };
  }, [fullScreenPhase]);

  return (
    // The foot of the window, edge to edge. The page and the side panel end at its rule (AppShell), so nothing is ever under it.
    <div className="absolute inset-x-0 bottom-0 z-[calc(var(--z-web-chrome)-1)] h-(--player-dock) border-t border-(--au-paper)/20 bg-page max-sm:hidden" data-au-fixed>
      <div data-player-pill className="relative size-full">
        <div
          data-pill-catching={catching || undefined}
          onAnimationEnd={() => setCatching(false)}
          className={`group/pill relative size-full px-6 ${hidden ? 'pointer-events-none invisible' : 'visible'} ${hasTrack ? 'cursor-pointer' : ''}`}
          role="region"
          aria-label="Player"
          onPointerEnter={warmFullScreenAssets}
          onFocus={warmFullScreenAssets}
          onClick={(e) => {
            if (!hasTrack) return;
            if ((e.target as HTMLElement).closest('button, a, input, [data-scrubber]')) return;
            setFullScreen(true);
          }}
        >
          <div
            ref={pillMixRef}
            data-mix-pill
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden  opacity-0"
          >
            <div
              data-mix-core
              className="absolute inset-y-0 left-1/2 w-[58%] -translate-x-1/2  will-change-[transform,opacity]"
              style={{
                background:
                  'radial-gradient(ellipse 68% 92% at 50% 50%, color-mix(in srgb, var(--systemPrimary) 16%, transparent) 0%, color-mix(in srgb, var(--systemPrimary) 5%, transparent) 54%, transparent 78%)',
              }}
            />
            <div
              data-mix-wave
              className="absolute inset-y-0 left-1/2 w-[96%] -translate-x-1/2  will-change-[transform,opacity]"
              style={{
                background:
                  'radial-gradient(ellipse 52% 110% at 50% 50%, transparent 24%, color-mix(in srgb, var(--systemPrimary) 16%, transparent) 50%, color-mix(in srgb, var(--systemPrimary) 6%, transparent) 68%, transparent 84%)',
              }}
            />
            <div
              data-mix-rim
              className="absolute inset-0  will-change-opacity"
              style={{
                boxShadow:
                  'inset 0 0 0 1px color-mix(in srgb, var(--systemPrimary) 24%, transparent), inset 0 0 18px color-mix(in srgb, var(--systemPrimary) 9%, transparent)',
              }}
            />
          </div>
          <div
            className="relative z-1 grid size-full grid-cols-[minmax(184px,1fr)_minmax(180px,560px)_minmax(auto,1fr)] items-center"
            style={{
              opacity: contentHidden ? 0 : 1,
              transition: contentHidden ? 'opacity 0.08s ease-out' : 'opacity 0.2s ease-out',
            }}
          >
        <div data-pill-transport className="mr-2 flex w-[196px] items-center justify-between">
          <button
            className={toggle}
            aria-label="Shuffle"
            aria-pressed={shuffle}
            onClick={() => (setShufflePulse((n) => n + 1), toggleShuffle())}
          >
            <ShuffleIcon size={28} pulse={shufflePulse} />
          </button>
          <div className="flex items-center gap-1.5">
            <button
              className={transport}
              disabled={!hasTrack}
              aria-label="Previous"
              onClick={previous}
            >
              <BackwardIcon size={26} pulse={prevPulse} />
            </button>
            <button className={transport} disabled={!hasTrack} aria-label={loading ? 'Loading' : playing ? 'Pause' : 'Play'} onClick={togglePlay}>
              {loading ? <PillLoader size={22} /> : <PlayPauseIcon playing={playing} size={28} />}
            </button>
            <button
              className={transport}
              disabled={!hasTrack || !hasNext}
              aria-label="Next"
              onClick={next}
            >
              <ForwardIcon size={26} pulse={nextPulse} />
            </button>
          </div>
          <button
            className={toggle}
            aria-label={repeat === 'one' ? 'Repeat one' : repeat === 'all' ? 'Repeat all' : 'Repeat'}
            aria-pressed={repeat !== 'off'}
            onClick={() => (setRepeatPulse((n) => n + 1), cycleRepeat())}
          >
            {repeat === 'one' ? <RepeatOneIcon size={28} pulse={repeatPulse} /> : <RepeatIcon size={28} pulse={repeatPulse} />}
          </button>
        </div>

        <div className="h-14 min-w-0 px-4">
          <Lcd />
        </div>

        <div
          className="group/actions relative flex items-center justify-end gap-[9px]"
          data-volume-open={volumeOpen || undefined}
          // A moment's grace: the level sits a few pixels from the speaker, and the
          // pointer crossing that gap (or overshooting the bar) shouldn't close it.
          onPointerEnter={() => {
            if (volumeHideTimerRef.current) {
              clearTimeout(volumeHideTimerRef.current);
              volumeHideTimerRef.current = null;
            }
          }}
          onPointerLeave={() => {
            if (volumeHideTimerRef.current) clearTimeout(volumeHideTimerRef.current);
            volumeHideTimerRef.current = setTimeout(() => {
              volumeHideTimerRef.current = null;
              setVolumeOpen(false);
            }, VOLUME_LEAVE_GRACE_MS);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setVolumeOpen(false);
          }}
        >
          <FavoriteButton videoId={videoId} className={fadingFavorite} />
          {track && <TrackMenu track={track} className={fading} placement="above-end" variant="now-playing" />}
          {/* Always here: the panel itself says whether this track has lyrics, and from where. */}
          <button className={fading} aria-label="Lyrics" aria-pressed={sidePanel === 'lyrics'} onClick={() => toggleSidePanel('lyrics')}>
            {sidePanel === 'lyrics' ? <LyricsActiveIcon size={18} /> : <LyricsIcon size={18} />}
          </button>
          <button
            className={fading}
            aria-label="Up Next"
            aria-pressed={sidePanel === 'up-next'}
            onClick={() => toggleSidePanel('up-next')}
          >
            <UpNextIcon size={18} />
          </button>
          {/* BitChord Connect: last before the volume, which must stay last for its slider to sit right. */}
          <DevicesButton className={fading} />
          <VolumeControl
            open={volumeOpen}
            onOpen={() => {
              if (volumeHideTimerRef.current) {
                clearTimeout(volumeHideTimerRef.current);
                volumeHideTimerRef.current = null;
              }
              setVolumeOpen(true);
            }}
            className={action}
          />
        </div>
          </div>
        </div>
      </div>
    </div>
  );
}
