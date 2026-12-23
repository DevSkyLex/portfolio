import type { AdminTimelineEntry } from '@vfortin/content-web-data-access/admin';
import { techDefinition } from '@vfortin/content-web-ui';
import { normalizeSearch } from '@internal/content-web-feature-admin/lib/utils/normalize-search/normalize-search.utils';

/**
 * Function matchesTimelineSearch
 *
 * @description
 * Search of the experience and education tables: every word of the query (case and accents ignored)
 * appears in the title, the place (in either language) or the key or name of a technology.
 *
 * @param {AdminTimelineEntry} entry - Row.
 * @param {string} query - Typed query.
 *
 * @returns {boolean} Whether the row matches.
 */
export function matchesTimelineSearch(entry: AdminTimelineEntry, query: string): boolean {
  const words: string[] = normalizeSearch(query).split(/\s+/).filter(Boolean);
  const techs: string[] = entry.techs.flatMap((key: string): string[] => [
    key,
    techDefinition(key).label,
  ]);
  const text: string = normalizeSearch(
    [entry.title.fr, entry.title.en, entry.place.fr, entry.place.en, ...techs].join(' '),
  );
  return words.every((word: string): boolean => text.includes(word));
}
