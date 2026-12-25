import {
  AdminArticleListSchema,
  AdminProjectDtoSchema,
  AdminProjectListSchema,
  ARTICLE_ORDER_LIMIT,
  ArticleOrderRequestSchema,
  ArticleRevisionRequestSchema,
  type ProjectRevisionRequest,
  ProjectRevisionRequestSchema,
  PublicationKindQuerySchema,
  PUBLICATION_TAXONOMY_LIMITS,
} from '@internal/content-contracts/lib/admin-project.contract';
import project from '@internal/content-contracts/lib/testing/admin-project.fixture.json';

/**
 * Function revisionOf
 *
 * @description
 * Selects editable revision fields from a full administrator DTO by removing server-managed identity and status fields.
 *
 * @param {typeof project} dto - Project data returned by the API or fixture.
 * @returns {Record<string, unknown>} Request payload containing only revision fields.
 */
function revisionOf(dto: typeof project): Record<string, unknown> {
  const revision: Record<string, unknown> = { ...dto };
  for (const field of ['id', 'slug', 'status', 'version', 'position', 'missing', 'media']) {
    delete revision[field];
  }
  return revision;
}

describe('AdminProjectDtoSchema', (): void => {
  it('accepts the fixture shared by the service and the admin screen', (): void => {
    expect(AdminProjectDtoSchema.parse(project).missing).toEqual(['cover.alt.en']);
    expect(
      AdminProjectListSchema.parse({ version: 1, member: [project], totalItems: 1 }).totalItems,
    ).toBe(1);
  });

  it('rejects a version that is not an integer', (): void => {
    expect(AdminProjectDtoSchema.safeParse({ ...project, version: 1.5 }).success).toBe(false);
  });
});

describe('AdminArticleListSchema', (): void => {
  it('requires the version a reorder quotes', (): void => {
    const list = { member: [], totalItems: 0 } as const;
    expect(AdminArticleListSchema.parse({ ...list, version: 3 }).version).toBe(3);
    expect(AdminArticleListSchema.safeParse(list).success).toBe(false);
    expect(AdminArticleListSchema.safeParse({ ...list, version: 0 }).success).toBe(false);
  });
});

describe('ArticleOrderRequestSchema', (): void => {
  it('accepts distinct identifiers up to the limit', (): void => {
    const ids: string[] = Array.from(
      { length: ARTICLE_ORDER_LIMIT },
      (_: unknown, index: number): string => `article-${index}`,
    );
    expect(ArticleOrderRequestSchema.parse({ ids }).ids).toEqual(ids);
    expect(ArticleOrderRequestSchema.safeParse({ ids: [...ids, 'more'] }).success).toBe(false);
    expect(ArticleOrderRequestSchema.safeParse({ ids: ['a', 'a'] }).success).toBe(false);
    expect(ArticleOrderRequestSchema.safeParse({ ids: [''] }).success).toBe(false);
  });
});

describe('ProjectRevisionRequestSchema', (): void => {
  it('accepts a cover with, without and with a null phone capture', (): void => {
    const phone = { media: project.media[1]?.id, alt: { fr: 'Mobile', en: 'Phone' } } as const;
    const parse = (cover: unknown): unknown =>
      ProjectRevisionRequestSchema.parse({ ...revisionOf(project), cover }).cover;
    expect(parse({ ...project.cover, phone })).toEqual({ ...project.cover, phone });
    expect(parse(project.cover)).toEqual(project.cover);
    expect(parse({ ...project.cover, phone: null })).toEqual({ ...project.cover, phone: null });
  });

  it('accepts bilingual taxonomy and rejects repeated tag keys', (): void => {
    const category = {
      key: 'architecture',
      label: { fr: 'Architecture', en: 'Architecture' },
    } as const;
    const tag = { key: 'server-rendering', label: { fr: ' Rendu serveur ' } } as const;
    const draft: Record<string, unknown> = {
      ...revisionOf(project),
      taxonomy: { category, tags: [tag] },
    };
    expect(ProjectRevisionRequestSchema.parse(draft).taxonomy).toEqual({
      category,
      tags: [{ key: 'server-rendering', label: { fr: 'Rendu serveur' } }],
    });
    expect(
      ProjectRevisionRequestSchema.safeParse({ ...draft, taxonomy: { category, tags: [tag, tag] } })
        .success,
    ).toBe(false);
  });

  it('selects articles explicitly while preserving the project collection by default', (): void => {
    expect(PublicationKindQuerySchema.parse({})).toEqual({ kind: 'project' });
    expect(PublicationKindQuerySchema.parse({ kind: 'article' })).toEqual({ kind: 'article' });
    expect(PublicationKindQuerySchema.safeParse({ kind: 'other' }).success).toBe(false);
  });

  it('round-trips all tags formerly split across article tags and technologies', (): void => {
    const tags: NonNullable<ProjectRevisionRequest['taxonomy']>['tags'] = Array.from(
      { length: PUBLICATION_TAXONOMY_LIMITS.tags },
      (_, i) => ({
        key: `term-${i}`,
        label: { fr: `Term ${i}`, en: `Term ${i}` },
      }),
    );
    const revision: Record<string, unknown> = { ...revisionOf(project), techs: undefined };
    expect(
      ArticleRevisionRequestSchema.parse({ ...revision, taxonomy: { category: null, tags } })
        .taxonomy?.tags,
    ).toHaveLength(24);
    expect(
      ArticleRevisionRequestSchema.safeParse({
        ...revision,
        taxonomy: { category: null, tags: [...tags, { key: 'extra', label: { fr: 'Extra' } }] },
      }).success,
    ).toBe(false);
  });

  it('accepts the revision built from the fixture and trims the texts', (): void => {
    const parsed: ProjectRevisionRequest = ProjectRevisionRequestSchema.parse({
      ...revisionOf(project),
      title: { fr: '  Library Trails  ', en: ' Library Trails ' },
    });
    expect(parsed.title).toEqual({ fr: 'Library Trails', en: 'Library Trails' });
    expect(parsed.period).toEqual({
      start: { year: 2025, month: 2 },
      end: { year: 2025, month: 10 },
    });
  });

  it.each([
    ['whole years', { start: { year: 2023, month: null }, end: { year: 2026, month: null } }],
    ['months of one year', { start: { year: 2023, month: 3 }, end: { year: 2023, month: 4 } }],
    ['a single month', { start: { year: 2023, month: 3 }, end: { year: 2023, month: 3 } }],
    ['mixed precision', { start: { year: 2023, month: 9 }, end: { year: 2023, month: null } }],
    ['an ongoing year', { start: { year: 2023, month: null }, end: null }],
  ])('accepts a period of %s', (_label, period): void => {
    expect(ProjectRevisionRequestSchema.safeParse({ ...revisionOf(project), period }).success).toBe(
      true,
    );
  });

  it.each([
    ['an empty French title', { title: { fr: '   ' } }],
    ['a plain http link', { siteUrl: 'http://example.com/demos/library-trails' }],
    ['a malformed tech key', { techs: ['Vue.js'] }],
    ['too many techs', { techs: Array.from({ length: 13 }, (_, i): string => `t${i}`) }],
    ['an article without French document', { article: { en: project.article.en } }],
    ['no period', { period: null }],
    ['a year before 1990', { period: { start: { year: 1989, month: null }, end: null } }],
    ['a thirteenth month', { period: { start: { year: 2023, month: 13 }, end: null } }],
    [
      'an end year before the start',
      { period: { start: { year: 2024, month: null }, end: { year: 2023, month: null } } },
    ],
    [
      'an end month before the start in the same year',
      { period: { start: { year: 2023, month: 4 }, end: { year: 2023, month: 3 } } },
    ],
    ['a cover without uuid', { cover: { media: 'cover.png', alt: { fr: 'Alt' } } }],
    [
      'a cover alternative text over 300 characters',
      { cover: { media: project.cover.media, alt: { fr: 'x'.repeat(301) } } },
    ],
    [
      'a phone capture without uuid',
      { cover: { ...project.cover, phone: { media: 'phone.png', alt: { fr: 'Alt' } } } },
    ],
    [
      'a phone capture alternative text over 300 characters',
      {
        cover: {
          ...project.cover,
          phone: { media: project.cover.media, alt: { fr: 'x'.repeat(301) } },
        },
      },
    ],
  ])('rejects %s', (_label, override): void => {
    expect(
      ProjectRevisionRequestSchema.safeParse({ ...revisionOf(project), ...override }).success,
    ).toBe(false);
  });
});
