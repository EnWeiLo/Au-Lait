import { useState } from 'react';
import { smallPrint } from '@/aulait/shelfNames';
import { BackButton } from '@/components/BackButton';
import { PrefetchLink } from '@/components/PrefetchLink';
import { useSetListSaved, useSignedIn } from '@/data/music/queries';
import type { QueueSource } from '@/playback/queue/timeline';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import type { AppleMotion } from '@/data/apple/motionArt';
import type { HeaderInfo } from '@/data/music/types';
import { HIGHEST_SQUARE_SIZE } from '@/lib/artwork';
import { Artwork } from './Artwork';
import { DescriptionText } from './DescriptionText';
import { ExplicitBadge } from './ExplicitBadge';
import { MotionArtwork } from './MotionArtwork';
import { isQueueSourceCurrent } from './nowPlayingMatch';
import { PlayingIndicator } from './PlayingIndicator';
import { artistHref } from './links';

interface DetailHeaderProps {
  info: HeaderInfo;
  /** Drawn where the cover would be, for a list that has none. */
  mark?: React.ReactNode;
  onPlay: () => void;
  onShuffle: () => void;
  canPlay: boolean;
  /** More actions after the library toggle (a Spotify playlist's Import). */
  extra?: React.ReactNode;
  /** Actions aligned on the right side of the header actions bar, parallel to the artwork. */
  rightActions?: React.ReactNode;
  /** Apple's motion artwork for an album, over the cover once it plays. */
  motion?: AppleMotion | null;
  /** Queue context source for showing the now-playing badge on this playlist/album header. */
  source?: QueueSource;
}

/** Shuffle (circle) · Play (pill), report §14; also the Spotify playlist's Import button. */
export const detailButton = {
  pill: 'au-word au-word-lit',
  circle:
    'grid size-9 place-items-center rounded-full text-secondary disabled:opacity-40 enabled:hover:text-primary',
};

/**
 * Album and playlist header (report §3, §14): artwork with its glow, title,
 * artist, metadata, a three-line description, then Shuffle · Play.
 */
export function DetailHeader({ info, mark, onPlay, onShuffle, canPlay, extra, rightActions, motion, source }: DetailHeaderProps) {
  const [expanded, setExpanded] = useState(false);
  const signedIn = useSignedIn();
  const setSaved = useSetListSaved();
  const library = signedIn ? info.library : null;
  // The full-screen player covers the page: its motion artwork holds still under it.
  const covered = useUi((s) => s.fullScreen);
  const isCurrent = usePlayer((s) => {
    if (!s.nowPlaying || !source || (source.type !== 'playlist' && source.type !== 'album')) return false;
    const activeSource = s.queue[s.index]?.source ?? null;
    return isQueueSourceCurrent(activeSource, source.type, source.id);
  });
  const isPlaying = usePlayer((s) => isCurrent && (s.status === 'playing' || s.status === 'buffering'));
  return (
    <>
      <div className="mx-(--body-gutter) pt-5 max-md:pt-4">
        <BackButton />
      </div>
      {/* Artwork beside the headings, description and actions; stacked and centred below 768px. */}
      <div className="mx-(--body-gutter) au-page-head mb-4 grid grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_1fr_auto] gap-x-[34px] pt-5 [grid-template-areas:'artwork_headings'_'artwork_description'_'artwork_actions'] max-md:grid-cols-[1fr] max-md:grid-rows-[auto] max-md:justify-items-center max-md:pt-3 max-md:text-center max-md:[grid-template-areas:'artwork'_'headings'_'actions'_'description']">
        <div className="relative w-[196px] self-start rounded-artwork-lg shadow-[0_10px_20px_0_var(--radiosityShadowColor)] [grid-area:artwork] max-lg:w-[168px] max-md:w-[168px]">
          <Artwork src={info.thumbnail} displayWidth={HIGHEST_SQUARE_SIZE} radius="var(--radius-artwork-large)" eager />
          {mark && !info.thumbnail && <span className="pointer-events-none absolute inset-0 grid place-items-center text-primary">{mark}</span>}
          {/* Apple's motion artwork, over the cover once it's playing. */}
          {motion && (
            <MotionArtwork
              key={motion.url}
              motion={motion}
              className="absolute inset-0 size-full rounded-artwork-lg object-cover opacity-0 transition-opacity duration-600 ease-in data-ready:opacity-100"
              playing={!covered}
            />
          )}
          {isCurrent && (
            <PlayingIndicator playing={isPlaying} className="pointer-events-none absolute right-3 bottom-3 z-2" />
          )}
        </div>
        <div className="flex flex-col pt-1 [grid-area:headings] max-md:items-center max-md:pt-5">
          <h1 className="flex items-center au-name max-md:justify-center">
            {info.title}
            {info.explicit && <ExplicitBadge size={16} />}
          </h1>
          {info.artists.length > 0 && (
            <div className="mt-1 type-title-3 text-primary">
              {info.artists.map((artist, i) => {
                const href = artistHref(artist.id);
                return (
                  <span key={`${artist.name}-${i}`}>
                    {i > 0 && ', '}
                    {href ? (
                      <PrefetchLink to={href} className="hover:underline">
                        {artist.name}
                      </PrefetchLink>
                    ) : (
                      artist.name
                    )}
                  </span>
                );
              })}
            </div>
          )}
          <div className="mt-1 type-callout-emphasized text-secondary">{smallPrint([info.subtitle, info.meta].filter(Boolean).join(' · '))}</div>
        </div>
        {info.description && (
          <div className="mt-5 flex max-w-[440px] items-end type-body-tall text-secondary [grid-area:description] max-md:mt-5">
            <p className={expanded ? 'min-w-0 whitespace-pre-line' : 'min-w-0 line-clamp-3'}>
              <DescriptionText text={info.description} />
            </p>
            {!expanded && info.description.length > 180 && (
              <button className="shrink-0 ps-[5px] type-subhead-emphasized text-primary" onClick={() => setExpanded(true)}>
                MORE
              </button>
            )}
          </div>
        )}
        <div className="mt-3.5 flex flex-wrap items-center gap-7 self-end [grid-area:actions] max-md:mt-5 max-md:justify-center">
          <button className={detailButton.pill} onClick={onPlay} disabled={!canPlay}>Play</button>
          <button className="au-word" onClick={onShuffle} disabled={!canPlay}>Shuffle</button>
          {library && (
            <button
              className="au-word"
              aria-pressed={library.saved}
              disabled={setSaved.isPending}
              onClick={() => setSaved.mutate({ playlistId: library.playlistId, saved: !library.saved })}
            >
              {library.saved ? 'In your library' : 'Add to Library'}
            </button>
          )}
          {extra}
          {rightActions && <div className="flex items-center gap-2.5 md:ml-auto">{rightActions}</div>}
        </div>
      </div>
    </>
  );
}
