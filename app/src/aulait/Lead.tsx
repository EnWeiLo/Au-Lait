import { Artwork } from '@/components/music/Artwork';
import { SquareLockup } from '@/components/music/Lockups';
import { ShelfScroller, ShelfTitle, trackItem } from '@/components/music/ShelfView';
import { shelfSection } from '@/components/shelf';
import { playList } from '@/components/music/play';
import type { Track } from '@/data/music/types';
import type { QueueSource } from '@/playback/queue/timeline';

const DAYS = ['日', '一', '二', '三', '四', '五', '六'];

/** Today, as the top of a page would have it. */
export function Today() {
  const now = new Date();
  return <p className="au-date">{`${now.getMonth() + 1} 月 ${now.getDate()} 日　星期${DAYS[now.getDay()]}`}</p>;
}

/** The song to go on with: its name as the headline, its sleeve no bigger than it has to be. */
export function Lead({ tracks, source, playing }: { tracks: Track[]; source: QueueSource; playing: string | null }) {
  const at = tracks.findIndex((t) => t.videoId !== playing);
  const track = tracks[at];
  if (!track) return null;
  return (
    <button type="button" className="au-lead" onClick={() => playList(tracks, at, { source })}>
      <Artwork src={track.thumbnail} displayWidth={200} aspect={1} radius="3px" eager />
      <span>
        <small>接著聽</small>
        <strong>{track.title}</strong>
        <em>{track.artists.map((a) => a.name).join('、')}</em>
      </span>
    </button>
  );
}

/** What was heard, known by its sleeves. */
export function Heard({ title, to, tracks }: { title: string; to: string; tracks: Track[] }) {
  return (
    <section className={shelfSection} aria-label={title}>
      <ShelfTitle title={title} to={to} />
      <ShelfScroller key={tracks.length} kind="square">
        {tracks.map((track) => (
          <li key={track.videoId}><SquareLockup item={{ ...trackItem(track), subtitle: track.artists.map((a) => a.name).join('、') }} /></li>
        ))}
      </ShelfScroller>
    </section>
  );
}
