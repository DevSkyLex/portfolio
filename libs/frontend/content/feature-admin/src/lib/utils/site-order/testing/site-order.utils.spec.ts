import type { AdminProject } from '@vfortin/content-web-data-access/admin';
import { NOTES, publication } from '@internal/content-web-feature-admin/lib/testing/publications';
import {
  changesSiteOrder,
  isSiteProject,
  siteOrder,
  type SiteOrder,
} from '@internal/content-web-feature-admin/lib/utils/site-order/site-order.utils';

/** Identifiers of publications, in their order. */
const ids = (publications: readonly AdminProject[]): string[] =>
  publications.map(({ id }: AdminProject): string => id);

describe('site order', (): void => {
  const first: AdminProject = publication('first');
  const second: AdminProject = publication('second');
  const note: AdminProject = publication('note', { taxonomy: NOTES });
  const draft: AdminProject = publication('draft', { status: 'draft' });

  it('tells a project by its category, whatever its kind, one stored before the categories included', (): void => {
    expect(isSiteProject(first)).toBe(true);
    expect(isSiteProject(publication('a', { kind: 'article' }))).toBe(true);
    expect(isSiteProject(note)).toBe(false);
    const { taxonomy, ...older }: AdminProject = first;
    expect(taxonomy).toBeDefined();
    expect(isSiteProject(older)).toBe(true);
  });

  it('lists the articles, then the projects, each part in the stored order', (): void => {
    const { articles, projects }: SiteOrder = siteOrder([second, note, draft, first]);
    expect(ids(articles)).toEqual(['note']);
    expect(ids(projects)).toEqual(['second', 'draft', 'first']);
  });

  it('counts only what a visitor sees as a change', (): void => {
    expect(changesSiteOrder([first, second], [second, first])).toBe(true);
    // A draft shows nowhere.
    expect(changesSiteOrder([first, draft, second], [draft, first, second])).toBe(false);
    // An article that passes a project keeps its place on the site.
    expect(changesSiteOrder([first, note], [note, first])).toBe(false);
  });
});
