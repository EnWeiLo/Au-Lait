import { isGap, line, type LyricLine } from '@/lyrics/model';
import type { Segment } from '@/playback/versionSwitch';

const shift = (l: LyricLine, by: number): LyricLine => ({
  ...l,
  timeMs: l.timeMs + by,
  words: l.words.map((w) => ({ ...w, startMs: w.startMs + by, endMs: w.endMs + by, syllables: w.syllables.map((s) => ({ ...s, startMs: s.startMs + by, endMs: s.endMs + by })) })),
  sungUntilMs: l.sungUntilMs === null ? null : l.sungUntilMs + by,
  background: l.background && shift(l.background, by),
});

/** A song's lines at the times its video sings them; what the video leaves out is left out. [segments] run from song to video. */
export function inVideo(lines: LyricLine[], segments: Segment[]): LyricLine[] {
  return lines
    .flatMap((l) => {
      // A line is where its middle is: one that starts a breath before the cut still belongs to what follows it.
      const s = segments.find((g) => l.timeMs + 400 >= g.fromStartMs && l.timeMs + 400 < g.fromStartMs + g.durationMs);
      return s ? [shift(l, s.toStartMs - s.fromStartMs)] : [];
    })
    .sort((a, b) => a.timeMs - b.timeMs);
}

/** A song's words with nothing said of when: for a video too far from the song to go by its times. Read by hand, not followed. */
export const unTimed = (lines: LyricLine[]): LyricLine[] =>
  lines.filter((l) => !isGap(l)).map((l) => line(0, l.text, { alignment: l.alignment, background: l.background && line(0, l.background.text) }));
