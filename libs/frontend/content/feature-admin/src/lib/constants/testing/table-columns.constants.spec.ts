import type { AdminProject, AdminTimelineEntry } from '@vfortin/content-web-data-access/admin';
import type { DataTableColumn, DataTableFacet } from '@vfortin/ui';
import { PROJECT_TABLE_COLUMNS } from '@internal/content-web-feature-admin/lib/constants/project-table-columns.constants';
import { PROJECT_TABLE_FACETS } from '@internal/content-web-feature-admin/lib/constants/project-table-facets.constants';
import { TIMELINE_TABLE_COLUMNS } from '@internal/content-web-feature-admin/lib/constants/timeline-table-columns.constants';

/**
 * Function project
 *
 * @description
 * Builds the fields of a project the columns and facets read.
 *
 * @param {Partial<AdminProject>} fields - Overrides.
 * @returns {AdminProject} Project.
 */
function project(fields: Partial<AdminProject>): AdminProject {
  return {
    title: { fr: 'Atlas', en: 'Atlas' },
    slug: 'atlas',
    status: 'draft',
    featured: false,
    missing: [],
    techs: [],
    version: 3,
    ...fields,
  } as unknown as AdminProject;
}

/**
 * Function entry
 *
 * @description
 * Builds the fields of a timeline entry the columns read.
 *
 * @param {Partial<AdminTimelineEntry>} fields - Overrides.
 * @returns {AdminTimelineEntry} Entry.
 */
function entry(fields: Partial<AdminTimelineEntry>): AdminTimelineEntry {
  return {
    title: { fr: 'Studio', en: 'Studio' },
    place: { fr: 'Lyon', en: 'Lyon' },
    start: { year: 2023, month: 1 },
    end: null,
    ...fields,
  } as unknown as AdminTimelineEntry;
}

/**
 * Function sortValues
 *
 * @description
 * Sort value of every sortable column for one row.
 *
 * @param {readonly DataTableColumn<T>[]} columns - Columns.
 * @param {T} row - Row.
 * @returns {Record<string, unknown>} Values by column id.
 */
function sortValues<T>(columns: readonly DataTableColumn<T>[], row: T): Record<string, unknown> {
  return Object.fromEntries(
    columns
      .filter((column: DataTableColumn<T>): boolean => column.sortValue !== undefined)
      .map((column: DataTableColumn<T>) => [column.id, column.sortValue?.(row)]),
  );
}

/**
 * Function ids
 *
 * @description
 * Ids of the columns meeting a condition.
 *
 * @param {readonly DataTableColumn<T>[]} columns - Columns.
 * @param {(column: DataTableColumn<T>) => boolean | undefined} condition - Condition.
 * @returns {string[]} Ids, in table order.
 */
function ids<T>(
  columns: readonly DataTableColumn<T>[],
  condition: (column: DataTableColumn<T>) => boolean | undefined,
): string[] {
  return columns.filter(condition).map((column: DataTableColumn<T>): string => column.id);
}

describe('PROJECT_TABLE_COLUMNS', (): void => {
  it('hides the secondary columns by default, still offered in the menu', (): void => {
    expect(ids(PROJECT_TABLE_COLUMNS, (column) => column.hiddenByDefault)).toEqual([
      'slug',
      'accueil',
      'completude',
      'version',
    ]);
    expect(ids(PROJECT_TABLE_COLUMNS, (column) => column.hideable === false)).toEqual([
      'titre',
      'actions',
    ]);
  });

  it('shows a column checked in the menu from the width of the other optional ones', (): void => {
    const width = (id: string): string | undefined =>
      PROJECT_TABLE_COLUMNS.find((column): boolean => column.id === id)?.class;
    expect(width('slug')).toBe(width('accueil'));
    expect(width('version')).toBe(width('accueil'));
  });

  it('gives a width to every column but the title, which fills the room left', (): void => {
    expect(ids(PROJECT_TABLE_COLUMNS, (column) => column.width === undefined)).toEqual(['titre']);
  });

  it('sorts by the French title, the category, the slug, the status and the version', (): void => {
    // A project answered without taxonomy belongs to « Projets ».
    expect(sortValues(PROJECT_TABLE_COLUMNS, project({}))).toEqual({
      titre: 'Atlas',
      categorie: 'Projets',
      slug: 'atlas',
      statut: 'draft',
      version: 3,
    });
  });
});

describe('PROJECT_TABLE_FACETS', (): void => {
  it('files an article under its status, category, tags, feature flag and completeness', (): void => {
    expect(PROJECT_TABLE_FACETS.map(({ label }): string => label)).toEqual([
      'Statut',
      'Catégorie',
      'Tags',
      'Mis en avant',
      'Complétude',
    ]);
    const value = (row: AdminProject): string[] =>
      PROJECT_TABLE_FACETS.map((facet: DataTableFacet<AdminProject>): string =>
        String(facet.value(row)),
      );
    expect(value(project({}))).toEqual(['brouillon', 'projects', '', 'non', 'complet']);
    expect(
      value(
        project({
          taxonomy: { category: { key: 'notes', label: { fr: 'Notes', en: 'Notes' } }, tags: [] },
        }),
      ),
    ).toEqual(['brouillon', 'notes', '', 'non', 'complet']);
    // An article without category is filed under none.
    expect(value(project({ kind: 'article' }))[1]).toBe('');
    expect(
      value(
        project({
          status: 'published',
          featured: true,
          missing: ['cover'] as unknown as AdminProject['missing'],
          techs: ['postgres'],
          taxonomy: {
            category: null,
            tags: [{ key: 'architecture', label: { fr: 'Architecture', en: 'Architecture' } }],
          },
        }),
      ),
    ).toEqual(['publie', '', 'architecture,postgresql', 'oui', 'a-completer']);
  });
});

describe('TIMELINE_TABLE_COLUMNS', (): void => {
  it('gives a width to every column but the title, which fills the room left', (): void => {
    expect(ids(TIMELINE_TABLE_COLUMNS, (column) => column.width === undefined)).toEqual([
      'intitule',
    ]);
  });

  it('sorts by title, place and period, an ongoing entry after every dated one', (): void => {
    const ongoing: Record<string, unknown> = sortValues(TIMELINE_TABLE_COLUMNS, entry({}));
    const ended: Record<string, unknown> = sortValues(
      TIMELINE_TABLE_COLUMNS,
      entry({ end: { year: 2024, month: 6 } as AdminTimelineEntry['end'] }),
    );
    expect(ongoing['intitule']).toBe('Studio');
    expect(ongoing['lieu']).toBe('Lyon');
    expect(Number(ongoing['periode'])).toBeGreaterThan(Number(ended['periode']));
  });
});
