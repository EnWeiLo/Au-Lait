import { useEffect, useRef, useState } from 'react';
import { getAudioOutputDelaySec, getPlayhead, onUserSeek, usePlayer } from '@/state/player';
import { LyricClock } from '@/lyrics/clock';
import { adjustedLyricsPositionMs, useLyricsSettings } from '@/lyrics/settings';

/** Where the song is, in milliseconds, smooth from frame to frame; everything on the stage is timed by it. */
class SongClock {
  private clock = new LyricClock(0);
  private track: string | null = null;
  private jumps = 0;
  private users = 0;
  private frame = 0;
  private readonly watchers = new Set<(ms: number) => void>();
  ms = 0;
  /** Stands in for the player, for pictures of the stage taken without one. */
  override: (() => number) | null = null;

  private listening = false;

  private tick = () => {
    const now = performance.now();
    if (this.override) this.ms = this.override();
    else {
      const id = usePlayer.getState().nowPlaying?.videoId ?? null;
      if (id !== this.track) {
        this.track = id;
        this.clock = new LyricClock(0);
      }
      const head = getPlayhead();
      const at = (head?.sec ?? 0) * 1000;
      if (!head || head.paused) this.clock.hold(at, now);
      else this.clock.frame(now, at, now, this.jumps);
      const late = head && !head.paused ? getAudioOutputDelaySec() * 1000 : 0;
      this.ms = adjustedLyricsPositionMs(Math.max(0, this.clock.displayedMs - late), useLyricsSettings.getState().offsetMs);
    }
    for (const w of this.watchers) w(this.ms);
    this.frame = requestAnimationFrame(this.tick);
  };

  watch(watcher: (ms: number) => void): () => void {
    if (!this.listening) {
      this.listening = true;
      onUserSeek(() => { this.jumps++; });
    }
    this.watchers.add(watcher);
    if (this.users++ === 0) {
      this.clock.restart();
      this.frame = requestAnimationFrame(this.tick);
    }
    return () => {
      this.watchers.delete(watcher);
      if (--this.users === 0) cancelAnimationFrame(this.frame);
    };
  }
}
export const songClock = new SongClock();
if (import.meta.env.DEV) Object.assign(window, { __auClock: songClock });

/** [read] of the moment, rendering only when its answer changes. */
export function useMoment<T>(read: (ms: number) => T, deps: unknown[]): T {
  const [value, setValue] = useState(() => read(songClock.ms));
  const last = useRef(value);
  useEffect(() => {
    const look = (ms: number) => {
      const next = read(ms);
      if (next !== last.current) setValue((last.current = next));
    };
    look(songClock.ms);
    return songClock.watch(look);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}
