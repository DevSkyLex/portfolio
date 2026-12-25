import { DomainError } from '@internal/content-domain/lib/errors/domain-error';
import { assertSkillGroup } from '@internal/content-domain/lib/profile/profile';
import {
  LocalizedText,
  type LocalizedTextProps,
} from '@internal/content-domain/lib/values/localized-text/localized-text';
import { Slug } from '@internal/content-domain/lib/values/slug/slug';
import {
  ArticleDocument,
  type ArticleBlock,
} from '@internal/content-domain/lib/values/article-document/article-document';
import { ProjectPeriod } from '@internal/content-domain/lib/values/project-period/project-period';
import { ArticleSeo } from '@internal/content-domain/lib/values/article-seo/article-seo';
import {
  ARTICLE_TITLE_LIMIT,
  Article,
  PROJECTS_CATEGORY,
  PUBLICATION_TAXONOMY_LIMITS,
  type ArticleProps,
  type PublicationTaxon,
  type PublicationTaxonomy,
} from '@internal/content-domain/lib/article/article';

/**
 * Constant MEDIA
 *
 * @description
 * Media identifiers referenced by the cover and figure fixtures.
 */
const MEDIA: readonly [string, string, string] = [
  '8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f',
  '3f2b8c1e-7a4d-4e2f-9b1a-0c5d6e7f8a90',
  '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d',
];

/**
 * Constant text
 *
 * @description
 * Creates a valid localized value for project aggregate tests.
 *
 * @param {string} fr - French source text.
 * @param {string} en - Optional English translation.
 * @returns {LocalizedText} Normalized domain value.
 */
const text: (fr: string, en?: string) => LocalizedText = (fr: string, en?: string): LocalizedText =>
  LocalizedText.of('test', en === undefined ? { fr } : ({ fr, en } satisfies LocalizedTextProps));

/**
 * Function doc
 *
 * @description
 * Builds an article document holding one paragraph, then the supplied figures.
 *
 * @param {string} paragraph - Paragraph text; blank text leaves the paragraph without content.
 * @param {readonly { media: string; alt: string }[]} figures - Figures appended to the paragraph.
 * @returns {ArticleDocument} Document value.
 */
function doc(
  paragraph: string,
  figures: readonly { media: string; alt: string }[] = [],
): ArticleDocument {
  const first: ArticleBlock =
    paragraph === ''
      ? { type: 'paragraph' }
      : { type: 'paragraph', content: [{ type: 'text', text: paragraph }] };
  return ArticleDocument.of('article', {
    type: 'doc',
    content: [
      first,
      ...figures.map((figure: { media: string; alt: string }): ArticleBlock => ({
        type: 'figure',
        attrs: { ...figure, caption: '' },
      })),
    ],
  });
}

/**
 * Function projectProps
 *
 * @description
 * Builds a complete valid project state and applies selected overrides for aggregate rule tests.
 *
 * @param {Partial<ArticleProps>} overrides - State fields replacing the valid defaults.
 * @returns {ArticleProps} Article state suitable for rehydration.
 */
function projectProps(overrides: Partial<ArticleProps> = {}): ArticleProps {
  return {
    id: 'p-1',
    slug: Slug.of('library-trails'),
    title: text('Library Trails', 'Library Trails'),
    summary: text('Résumé', 'Summary'),
    lead: text('Intro', 'Lead'),
    period: ProjectPeriod.of({ start: { year: 2026, month: null }, end: null }),
    client: text('Projet personnel', 'Personal project'),
    role: text('Conception', 'Design'),
    place: text('Android et iOS', 'Android and iOS'),
    siteUrl: null,
    techs: ['flutter', 'dart'],
    featured: true,
    position: 0,
    status: 'draft',
    version: 1,
    article: { fr: doc('Paragraphe'), en: doc('Paragraph') },
    cover: null,
    seo: ArticleSeo.empty(),
    ...overrides,
  };
}

describe('Article', (): void => {
  it('publishes when every requested locale is complete', (): void => {
    const project: Article = Article.rehydrate(projectProps());
    project.publish(['fr', 'en']);
    expect(project.isPublished()).toBe(true);
    project.unpublish();
    expect(project.status).toBe('draft');
  });

  it('refuses English publication and lists the missing fields', (): void => {
    const project: Article = Article.rehydrate(projectProps({ lead: text('Intro') }));
    expect((): void => project.publish(['fr', 'en'])).toThrow(DomainError);
    expect(project.missingFor(['fr', 'en'])).toEqual(['lead.en']);
    expect(project.isPublished()).toBe(false);
  });

  it('publishes in French only even without a translation', (): void => {
    const project: Article = Article.rehydrate(
      projectProps({ lead: text('Intro'), article: { fr: doc('Texte') } }),
    );
    project.publish(['fr']);
    expect(project.isPublished()).toBe(true);
  });

  it('reports an empty or absent article document', (): void => {
    const project: Article = Article.rehydrate(projectProps({ article: { fr: doc('  ') } }));
    expect(project.missingFor(['fr', 'en'])).toEqual(['article.fr', 'article.en']);
    expect((): void => project.publish(['fr'])).toThrow(
      expect.objectContaining({ code: 'content.project-incomplete', details: ['article.fr'] }),
    );
  });

  it('reports figures and a cover without alternative text, per locale', (): void => {
    const project: Article = Article.rehydrate(
      projectProps({
        article: {
          fr: doc('', [{ media: MEDIA[1], alt: 'Écran' }]),
          en: doc('Text', [{ media: MEDIA[2], alt: ' ' }]),
        },
        cover: { media: MEDIA[0], alt: { fr: 'Accueil', en: '  ' } },
      }),
    );
    expect(project.missingFor(['fr', 'en'])).toEqual(['article.en.figures', 'cover.alt.en']);
    const untranslated: Article = Article.rehydrate(
      projectProps({ cover: { media: MEDIA[0], alt: { fr: '' } } }),
    );
    expect(untranslated.missingFor(['fr', 'en'])).toEqual(['cover.alt.fr', 'cover.alt.en']);
  });

  it('keeps a broken or undescribed diagram in a draft and out of a publication', (): void => {
    const drawn = (source: string): ArticleDocument =>
      ArticleDocument.of('article', {
        type: 'doc',
        content: [
          {
            type: 'codeBlock',
            attrs: { language: 'architecture' },
            content: [{ type: 'text', text: source }],
          },
        ],
      });
    const project: Article = Article.rehydrate(
      projectProps({ article: { fr: drawn('description: Le site.\na: A'), en: drawn('a: A') } }),
    );
    expect(project.missingFor(['fr', 'en'])).toEqual(['article.en.diagrams']);
    expect((): void => project.publish(['fr', 'en'])).toThrow(
      expect.objectContaining({
        code: 'content.project-incomplete',
        details: ['article.en.diagrams'],
      }),
    );
    project.publish(['fr']);
    expect((): void =>
      project.revise(projectProps({ article: { fr: drawn('description: Le site.\na -> b') } }), [
        'fr',
      ]),
    ).toThrow(expect.objectContaining({ details: ['article.fr.diagrams'] }));
  });

  it('requires the alternative text of the phone capture, per locale', (): void => {
    const cover: ArticleProps['cover'] = {
      media: MEDIA[0],
      alt: { fr: 'Accueil', en: 'Home' },
      phone: { media: MEDIA[1], alt: { fr: 'Mobile', en: ' ' } },
    };
    const project: Article = Article.rehydrate(projectProps({ cover }));
    expect(project.missingFor(['fr', 'en'])).toEqual(['cover.phone.alt.en']);
    expect((): void => project.publish(['fr', 'en'])).toThrow(
      expect.objectContaining({ details: ['cover.phone.alt.en'] }),
    );
    expect(
      Article.rehydrate(projectProps({ cover: { ...cover, phone: null } })).missingFor([
        'fr',
        'en',
      ]),
    ).toEqual([]);
  });

  it('lists the phone capture after the cover and names both pictures', (): void => {
    const project: Article = Article.rehydrate(
      projectProps({
        article: { fr: doc('a', [{ media: MEDIA[1], alt: 'a' }]) },
        cover: {
          media: MEDIA[0],
          alt: { fr: 'c' },
          phone: { media: MEDIA[2], alt: { fr: 'm' } },
        },
      }),
    );
    expect(project.mediaIds()).toEqual([MEDIA[0], MEDIA[2], MEDIA[1]]);
    expect([...project.coverMedia()]).toEqual([
      ['cover', MEDIA[0]],
      ['cover.phone', MEDIA[2]],
    ]);
    expect(Article.rehydrate(projectProps()).coverMedia().size).toBe(0);
  });

  it('lists its media once, the cover first', (): void => {
    const project: Article = Article.rehydrate(
      projectProps({
        article: {
          fr: doc('a', [
            { media: MEDIA[1], alt: 'a' },
            { media: MEDIA[0], alt: 'b' },
          ]),
          en: doc('b', [
            { media: MEDIA[2], alt: 'c' },
            { media: MEDIA[1], alt: 'd' },
          ]),
        },
        cover: { media: MEDIA[0], alt: { fr: 'c' } },
      }),
    );
    expect(project.mediaIds()).toEqual([MEDIA[0], MEDIA[1], MEDIA[2]]);
    expect(Article.rehydrate(projectProps({ article: { fr: doc('a') } })).mediaIds()).toEqual([]);
  });

  it.each([
    ['a negative position', { position: -1 }],
    ['a zero version', { version: 0 }],
    ['a non-https link', { siteUrl: 'http://example.com' }],
    ['an invalid tech key', { techs: ['Vue.js'] }],
    ['a duplicate tech', { techs: ['dart', 'dart'] }],
    ['a cover without media', { cover: { media: ' ', alt: { fr: 'a' } } }],
    [
      'a phone capture without media',
      { cover: { media: MEDIA[0], alt: { fr: 'a' }, phone: { media: ' ', alt: { fr: 'a' } } } },
    ],
  ])('refuse %s', (_label, overrides): void => {
    expect((): Article =>
      Article.rehydrate(projectProps(overrides as Partial<ArticleProps>)),
    ).toThrow(DomainError);
  });

  it('exposes its identity and keeps a copy of its techs', (): void => {
    const techs: string[] = ['flutter'];
    const project: Article = Article.rehydrate(projectProps({ techs, position: 3, version: 2 }));
    techs.push('dart');
    expect([project.id, project.slug.value, project.position, project.version]).toEqual([
      'p-1',
      'library-trails',
      3,
      2,
    ]);
    expect(project.snapshot().techs).toEqual(['flutter']);
  });

  it('revises a draft freely, even into an incomplete text', (): void => {
    const project: Article = Article.rehydrate(projectProps());
    project.revise({ ...projectProps(), title: text('Nouveau') }, ['fr', 'en']);
    expect(project.snapshot().title.fr).toBe('Nouveau');
    expect(project.missingFor(['fr', 'en'])).toEqual(['title.en']);
  });

  it('keeps a published project complete', (): void => {
    const project: Article = Article.rehydrate(projectProps({ status: 'published' }));
    expect((): void =>
      project.revise({ ...projectProps(), lead: text('Intro') }, ['fr', 'en']),
    ).toThrow(
      expect.objectContaining({ code: 'content.project-incomplete', details: ['lead.en'] }),
    );
    expect((): void =>
      project.revise({ ...projectProps(), article: { fr: doc('Texte') } }, ['fr', 'en']),
    ).toThrow(expect.objectContaining({ details: ['article.en'] }));
    expect((): void =>
      project.revise({ ...projectProps(), cover: { media: MEDIA[0], alt: { fr: 'Accueil' } } }, [
        'fr',
        'en',
      ]),
    ).toThrow(expect.objectContaining({ details: ['cover.alt.en'] }));
    project.revise(
      {
        ...projectProps(),
        title: text('Library Trails 2', 'Library Trails 2'),
        cover: { media: MEDIA[0], alt: { fr: 'Accueil', en: 'Home' } },
      },
      ['fr', 'en'],
    );
    expect(project.snapshot()).toMatchObject({
      title: { en: 'Library Trails 2' },
      cover: { media: MEDIA[0], alt: { fr: 'Accueil', en: 'Home' } },
    });
  });

  it('revises the search texts without making them a publication requirement', (): void => {
    const project: Article = Article.rehydrate(projectProps({ status: 'published' }));
    const seo: ArticleSeo = ArticleSeo.of({
      title: { fr: 'Library Trails, suivi de séries' },
      description: {},
      keywords: { fr: ['Flutter'] },
    });
    project.revise({ ...projectProps(), seo }, ['fr', 'en']);
    expect(project.snapshot().seo.in('fr').title).toBe('Library Trails, suivi de séries');
    expect(project.snapshot().seo.in('fr').keywords).toEqual(['Flutter']);
    expect(project.missingFor(['fr', 'en'])).toEqual([]);
    project.revise({ ...projectProps(), seo: ArticleSeo.empty() }, ['fr', 'en']);
    expect(project.snapshot().seo.in('fr')).toEqual({
      title: null,
      description: null,
      keywords: [],
    });
  });

  it('only revises the editable fields', (): void => {
    const project: Article = Article.rehydrate(projectProps());
    // @ts-expect-error Runtime boundary deliberately receives immutable fields and must ignore them.
    project.revise({ ...projectProps(), id: 'other', status: 'published', version: 9 }, ['fr']);
    expect(project.snapshot()).toMatchObject({ id: 'p-1', status: 'draft', version: 1 });
  });

  it('accepts an https link', (): void => {
    const project: Article = Article.rehydrate(projectProps({ siteUrl: 'https://example.com' }));
    expect(project.snapshot().siteUrl).toBe('https://example.com');
  });
});

describe('assertSkillGroup', (): void => {
  it('requires at least one tech', (): void => {
    const group: Parameters<typeof assertSkillGroup>[0] = {
      id: 'g',
      domain: text('Outils'),
      techs: [],
      usage: text('u'),
      position: 0,
    };
    expect(() => assertSkillGroup(group)).toThrow(DomainError);
    const filled: {
      techs: { key: string; language: null }[];
      id: string;
      domain: LocalizedText;
      usage: LocalizedText;
      position: number;
    } = { ...group, techs: [{ key: 'git', language: null }] };
    expect(assertSkillGroup(filled)).toBe(filled);
  });
});

describe('editorial article classification', (): void => {
  it('treats legacy aggregates as projects and copies classification arrays', (): void => {
    expect(Article.rehydrate(projectProps()).kind).toBe('project');
    const tags: PublicationTaxon[] = [{ key: 'angular', label: text('Angular', 'Angular') }];
    const article: Article = Article.rehydrate(
      projectProps({
        kind: 'article',
        taxonomy: {
          category: { key: 'architecture', label: text('Architecture', 'Architecture') },
          tags,
        },
      }),
    );
    tags.length = 0;
    expect(article.taxonomy.tags.map((tag) => tag.key)).toEqual(['angular', 'flutter', 'dart']);
    expect(article.snapshot().taxonomy.tags).toHaveLength(1);
    expect(article.missingFor(['fr', 'en'])).toEqual([]);
  });

  it('combines explicit tags and former technologies without preserving removed tags', (): void => {
    const flutter: PublicationTaxon = { key: 'flutter', label: text('Flutter', 'Flutter') };
    const article: Article = Article.rehydrate(
      projectProps({ taxonomy: { category: PROJECTS_CATEGORY, tags: [flutter] } }),
    );
    expect(article.taxonomy.tags).toEqual([flutter, { key: 'dart', label: text('dart', 'dart') }]);

    article.revise({ ...article.snapshot(), taxonomy: undefined, techs: undefined }, ['fr']);
    expect(article.taxonomy.tags.map((tag) => tag.key)).toEqual(['flutter', 'dart']);

    article.revise({ ...article.snapshot(), taxonomy: undefined, techs: ['kotlin'] }, ['fr']);
    expect(article.taxonomy.tags.map((tag) => tag.key)).toEqual(['flutter', 'kotlin']);
    expect(article.snapshot().taxonomy.tags).toEqual([flutter]);

    article.revise(
      {
        ...article.snapshot(),
        techs: undefined,
        taxonomy: { category: PROJECTS_CATEGORY, tags: [flutter] },
      },
      ['fr'],
    );
    expect(article.taxonomy.tags).toEqual([flutter]);
  });

  it('retains the full historical tag and technology lists within the combined limit', (): void => {
    const tags: PublicationTaxon[] = Array.from({ length: 12 }, (_, i) => ({
      key: `topic-${i}`,
      label: text(`Topic ${i}`, `Topic ${i}`),
    }));
    const techs: string[] = Array.from({ length: 12 }, (_, i) => `tech-${i}`);
    const taxonomy: PublicationTaxonomy = { category: PROJECTS_CATEGORY, tags };
    const article: Article = Article.rehydrate(projectProps({ taxonomy, techs }));
    expect(article.taxonomy.tags).toHaveLength(PUBLICATION_TAXONOMY_LIMITS.tags);
    expect(() => Article.rehydrate(projectProps({ taxonomy, techs: [...techs, 'extra'] }))).toThrow(
      DomainError,
    );
  });

  it('projects an overlong historical technology into a bounded tag without changing storage', (): void => {
    const tech: string = 'long-technology-key-'.repeat(7) + 'name';
    const article: Article = Article.rehydrate(projectProps({ techs: [tech] }));
    const tag: PublicationTaxon | undefined = article.taxonomy.tags[0];
    expect(tag?.key).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(tag?.key.length).toBeLessThanOrEqual(PUBLICATION_TAXONOMY_LIMITS.key);
    expect(tag?.label.in('fr').length).toBeLessThanOrEqual(PUBLICATION_TAXONOMY_LIMITS.label);
    expect(article.snapshot().techs).toEqual([tech]);
    expect(Article.rehydrate(article.snapshot()).taxonomy.tags[0]?.key).toBe(tag?.key);
  });

  it('requires a translated category and translated tags before publishing an article', (): void => {
    const article: Article = Article.rehydrate(projectProps({ kind: 'article' }));
    expect(article.missingFor(['fr', 'en'])).toContain('taxonomy.category');
    expect((): void => article.publish(['fr', 'en'])).toThrow(DomainError);
    const classified: Article = Article.rehydrate(
      projectProps({
        kind: 'article',
        taxonomy: {
          category: { key: 'architecture', label: text('Architecture') },
          tags: [{ key: 'angular', label: text('Angular') }],
        },
      }),
    );
    expect(classified.missingFor(['fr', 'en'])).toEqual([
      'taxonomy.category.label.en',
      'taxonomy.tags.0.label.en',
    ]);
  });

  it('rejects invalid, duplicated, excessive and oversized taxonomy entries', (): void => {
    const category: PublicationTaxon = {
      key: 'architecture',
      label: text('Architecture', 'Architecture'),
    };
    const taxonomies: PublicationTaxonomy[] = [
      { category: { ...category, key: 'Invalid Key' }, tags: [] },
      { category: { ...category, label: text('x'.repeat(81)) }, tags: [] },
      { category, tags: [category, category] },
      { category, tags: Array.from({ length: 25 }, (_, i) => ({ ...category, key: `tag-${i}` })) },
    ];
    for (const taxonomy of taxonomies) {
      expect(() => Article.rehydrate(projectProps({ kind: 'article', taxonomy }))).toThrow(
        DomainError,
      );
    }
    expect(
      Article.rehydrate(projectProps({ taxonomy: { category, tags: [] } })).taxonomy,
    ).toMatchObject({ category });
  });

  it('preserves the article kind and rejects incomplete changes after publication', (): void => {
    const article: Article = Article.rehydrate(
      projectProps({
        kind: 'article',
        taxonomy: {
          category: { key: 'architecture', label: text('Architecture', 'Architecture') },
          tags: [],
        },
      }),
    );
    article.publish(['fr', 'en']);
    expect(() =>
      article.revise({ ...article.snapshot(), taxonomy: { category: null, tags: [] } }, [
        'fr',
        'en',
      ]),
    ).toThrow(DomainError);
    expect(article.kind).toBe('article');
    expect(article.taxonomy.category?.key).toBe('architecture');
  });
});

describe('Article order', (): void => {
  /**
   * Function at
   *
   * @description
   * Publication stored at a position.
   *
   * @param {string} id - Identifier.
   * @param {number} position - Stored position.
   * @param {Partial<ArticleProps>} overrides - Other replaced fields.
   * @returns {Article} Publication.
   */
  const at = (id: string, position: number, overrides: Partial<ArticleProps> = {}): Article =>
    Article.rehydrate(projectProps({ id, position, ...overrides }));

  it('applies a permutation of projects and articles and returns the moved ones only', (): void => {
    const stored: Article[] = [at('a', 0), at('b', 0, { kind: 'article' }), at('c', 2)];
    const moved: Article[] = Article.reorder(stored, ['b', 'a', 'c']);
    expect(moved.map((article: Article): string => article.id)).toEqual(['a']);
    expect([...stored].sort(Article.compare).map((article: Article): string => article.id)).toEqual(
      ['b', 'a', 'c'],
    );
    expect(stored.map((article: Article): number => article.version)).toEqual([1, 1, 1]);
  });

  it.each([
    ['a missing publication', ['a']],
    ['an unknown publication', ['a', 'x']],
    ['a repeated publication', ['a', 'a']],
    ['a repeated publication besides every other', ['a', 'b', 'a']],
  ])('refuses %s', (_label: string, ids: string[]): void => {
    const stored: Article[] = [at('a', 0), at('b', 1)];
    expect((): Article[] => Article.reorder(stored, ids)).toThrow(
      expect.objectContaining({ code: 'content.article-order-invalid', details: ['ids'] }),
    );
    expect(stored.map((article: Article): number => article.position)).toEqual([0, 1]);
  });

  it('breaks a tie of positions by identifier', (): void => {
    expect(Article.compare(at('a', 1), at('b', 1))).toBe(-1);
    expect(Article.compare(at('b', 1), at('a', 1))).toBe(1);
    expect(Article.compare(at('a', 1), at('a', 1))).toBe(0);
  });
});

describe('Article.duplicate', (): void => {
  it('starts an unfeatured draft with the same content under the title of a copy', (): void => {
    const source: Article = Article.rehydrate(
      projectProps({
        kind: 'article',
        status: 'published',
        featured: true,
        version: 7,
        position: 2,
        title: text('Titre', 'Title'),
        cover: { media: MEDIA[0], alt: { fr: 'Accueil', en: 'Home' } },
        taxonomy: {
          category: { key: 'architecture', label: text('Architecture', 'Architecture') },
          tags: [],
        },
      }),
    );
    const copy: Article = source.duplicate({
      id: 'copy',
      slug: Slug.of('titre-copie'),
      position: 9,
    });
    expect(copy.snapshot()).toEqual({
      ...source.snapshot(),
      id: 'copy',
      slug: Slug.of('titre-copie'),
      position: 9,
      status: 'draft',
      version: 1,
      featured: false,
      title: text('Titre (copie)', 'Title (copy)'),
    });
    expect(source.isPublished()).toBe(true);
  });

  it('leaves a missing English title missing', (): void => {
    const source: Article = Article.rehydrate(projectProps({ title: text('Titre') }));
    expect(source.copyTitle().toProps()).toEqual({ fr: 'Titre (copie)' });
  });

  it('cuts a long title, never in the middle of a character', (): void => {
    const long: string = 'x'.repeat(ARTICLE_TITLE_LIMIT);
    const pairs: string = `x${'\u{1F600}'.repeat(ARTICLE_TITLE_LIMIT / 2)}`.slice(
      0,
      ARTICLE_TITLE_LIMIT - 1,
    );
    const title: LocalizedText = Article.rehydrate(
      projectProps({ title: text(long, pairs) }),
    ).copyTitle();
    expect(title.fr).toHaveLength(ARTICLE_TITLE_LIMIT);
    expect(title.fr.endsWith('x (copie)')).toBe(true);
    expect(title.in('en').length).toBeLessThanOrEqual(ARTICLE_TITLE_LIMIT);
    expect(title.in('en').endsWith('\u{1F600} (copy)')).toBe(true);
  });
});
