import { shelfName } from '@/aulait/shelfNames';
import { PrefetchLink } from '@/components/PrefetchLink';
import type { CategoryGroup } from '@/data/music/types';
import { browseHref } from './links';

/** Moods and genres as a contents page: names in columns, ruled off (the phone's ExploreScreen.kt). */
export function CategoryTiles({ groups }: { groups: CategoryGroup[] }) {
  return (
    <>
      {groups.map((group) => (
        <section key={group.title} className="mx-(--body-gutter) mb-12 pt-5" aria-label={group.title}>
          <h2 className="mb-3 type-title-2-emphasized">{shelfName(group.title)}</h2>
          <ul className="grid grid-cols-4 gap-x-9 max-lg:grid-cols-3 max-[607px]:grid-cols-2">
            {group.categories.map((category) => (
              <li key={`${category.title}-${category.link.params}`}>
                <PrefetchLink to={browseHref(category.link)} className="au-topic">{shelfName(category.title)}</PrefetchLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
