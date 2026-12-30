import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Track } from '@/data/music/types';
import { lookupLyrics, type LyricsResult } from '@/lyrics/repository';
import { useLyrics } from '@/lyrics/useLyrics';
import { useParty } from '@/party/listenTogether';
import { otherVersionOf, versionsOf } from '@/playback/versionSwitch';
import { choiceOf } from './flow';
import { inVideo, unTimed } from './mvTime';

/** Longer apart than this, with nothing to say how they line up, a song's times mean nothing in its video. */
export const LOOSE_SEC = 3;

/** Song or video, and the other cut YouTube pairs it with. */
export function useVersions(track: Track | null) {
  const party = useParty((s) => !!s.code);
  const { data } = useQuery({
    queryKey: ['versions', track?.videoId],
    queryFn: () => versionsOf(track!),
    enabled: !!track && !party && !track.videoId.startsWith('src:'),
    staleTime: Infinity,
    retry: false,
  });
  return party ? undefined : data;
}

/** The playing track's lyrics; a music video sings its song's, moved to where the video has them. */
export function useStageLyrics(track: Track | null, versions: ReturnType<typeof useVersions>, durationSec: number): { lyrics: LyricsResult | null | undefined; isLoading: boolean } {
  const own = useLyrics();
  // Where YouTube pairs it with nothing, the song is looked for; without its length there is no telling whose times these are.
  const searching = !!versions?.isVideo && !versions.official;
  const found = useQuery({
    queryKey: ['versions', 'song-of', track?.videoId],
    queryFn: () => otherVersionOf(track!),
    enabled: searching && !!track,
    staleTime: Infinity,
    retry: false,
  });
  const song = versions?.isVideo ? (versions.official ?? found.data ?? null) : null;
  const picked = track ? choiceOf(track.videoId) : null;
  const apart = song?.track.durationSec && durationSec ? Math.abs(song.track.durationSec - durationSec) : Infinity;
  const wanted = !!song && !picked && (!!song.map || apart <= LOOSE_SEC);
  const other = useQuery({
    queryKey: ['lyrics', 'song-of', track?.videoId, song?.track.videoId],
    enabled: wanted,
    staleTime: Infinity,
    retry: false,
    queryFn: () => {
      const t = song!.track;
      return lookupLyrics({ videoId: t.videoId, title: t.title, artist: t.artists.map((a) => a.name).join(', '), durationMs: (t.durationSec ?? 0) * 1000, album: t.album?.name ?? null });
    },
  });
  const moved = useMemo(() => {
    if (!wanted || !other.data?.synced) return null;
    const lines = song!.map ? inVideo(other.data.lines, song!.map.inverted().segments) : other.data.lines;
    return lines.length ? { ...other.data, lines } : null;
  }, [wanted, other.data, song]);
  const loose = !!song && !picked && !!own.data?.synced && apart > LOOSE_SEC;
  const plain = useMemo(() => (loose ? { ...own.data!, synced: false, lines: unTimed(own.data!.lines) } : null), [loose, own.data]);
  if (searching && !picked && found.isLoading) return { lyrics: null, isLoading: true };
  if (!song || picked) return { lyrics: own.data, isLoading: own.isLoading };
  if (moved) return { lyrics: moved, isLoading: false };
  if (wanted && other.isLoading) return { lyrics: null, isLoading: true };
  // Too far apart to go by, and nothing to say how: the words to read, rather than words that wander.
  return { lyrics: plain ?? own.data, isLoading: own.isLoading };
}
