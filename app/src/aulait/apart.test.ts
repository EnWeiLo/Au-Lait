import { describe, expect, it } from 'vitest';
import type { QueueEntry, QueueTier } from '@/playback/queue/timeline';
import { suits } from '@/playback/versionSwitch';
import { nextShown, passedBy, takeUp } from './apart';

const row = (id: string, video = false, tier: QueueTier = 'context') => ({ entryId: `e${id}`, tier, source: null, track: { videoId: id, title: id, video } }) as unknown as QueueEntry;
const without = new Set(['b', 'c', 'u']);

describe('with the pictures on', () => {
  it('goes past the songs that have no video, to the next that may', () => {
    const queue = [row('a', true), row('b'), row('c'), row('d'), row('e', true)];
    expect(nextShown(queue, 1, without)).toBe(3);
    expect(nextShown(queue, 2, without, -1)).toBe(0);
    expect(nextShown(queue.slice(0, 3), 1, without)).toBe(-1);
  });
  it('plays what was queued by hand, and passes by what is not from YouTube', () => {
    expect(passedBy(row('u', false, 'user'), without)).toBe(false);
    expect(passedBy(row('disk:1'), without)).toBe(true);
  });
  it('takes up what it went past, in order, when they are off again', () => {
    const queue = ['a', 'b', 'c', 'd', 'e'].map((id) => row(id));
    const got = takeUp(queue, 3, new Set(['eb', 'ec']));
    expect(got.queue.map((e) => e.track.videoId)).toEqual(['a', 'd', 'b', 'c', 'e']);
    expect(got.index).toBe(1);
    expect(takeUp(queue, 3, new Set()).index).toBe(3);
  });
  it('takes a searched video only from the artist themselves', () => {
    const by = (name: string) => ({ artists: [{ name, id: null }] }) as never;
    expect(suits(by('Crispy脆樂團'), by('喵'))).toBe(false);
    expect(suits(by('告五人'), by('告五人 Accusefive'))).toBe(true);
  });
});
