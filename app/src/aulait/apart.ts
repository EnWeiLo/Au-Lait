import { create } from 'zustand';
import type { QueueEntry } from '@/playback/queue/timeline';

/**
 * Two ways of listening, kept apart: with the pictures there are only videos,
 * without them only songs. A song that has no video is passed by while the
 * pictures are on. It keeps its place in the queue, dimmed, and is played
 * when they are off again.
 */
export const useApart = create<{ on: boolean; without: ReadonlySet<string> }>()(() => ({ on: false, without: new Set<string>() }));

export function noVideoOf(videoId: string): void {
  useApart.setState((s) => (s.without.has(videoId) ? s : { without: new Set(s.without).add(videoId) }));
}

/** From elsewhere than YouTube, so there is no video to look for. */
const elsewhere = (id: string) => id.startsWith('disk:') || id.startsWith('src:');

/** Whether [entry] is passed by while the pictures are on. What was queued by hand was meant, and is played. */
export const passedBy = (entry: QueueEntry, without: ReadonlySet<string>): boolean =>
  entry.tier !== 'user' && (without.has(entry.track.videoId) || (!entry.track.video && elsewhere(entry.track.videoId)));

/** The first row from [from] on that is not passed by, going [step]; -1 where there is none. */
export function nextShown(queue: readonly QueueEntry[], from: number, without: ReadonlySet<string>, step: 1 | -1 = 1): number {
  for (let i = from; i >= 0 && i < queue.length; i += step) if (!passedBy(queue[i]!, without)) return i;
  return -1;
}

/** The queue with what was [passed] on the way here put after the playing row, in the order it had. */
export function takeUp(queue: readonly QueueEntry[], index: number, passed: ReadonlySet<string>): { queue: QueueEntry[]; index: number } {
  const back = queue.filter((e, i) => i < index && passed.has(e.entryId));
  if (!back.length) return { queue: [...queue], index };
  const before = queue.slice(0, index).filter((e) => !passed.has(e.entryId));
  return { queue: [...before, queue[index]!, ...back, ...queue.slice(index + 1)], index: before.length };
}
