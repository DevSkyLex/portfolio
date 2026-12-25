import {
  ArticleDtoSchema,
  ArticlePreviewDtoSchema,
  type ContentSnapshot,
  ContentSnapshotQuerySchema,
  ContentSnapshotSchema,
} from '@internal/content-contracts/lib/content-snapshot.contract';
import snapshot from '@internal/content-contracts/lib/testing/content-snapshot.fixture.json';

describe('ContentSnapshotSchema', (): void => {
  it('accepts the fixture shared by the service and the site', (): void => {
    expect(ContentSnapshotSchema.parse(snapshot).projects[0]?.slug).toBe('library-trails');
  });

  it('reads articles with locale-independent taxonomy keys and localized labels', (): void => {
    const article = {
      ...snapshot.projects[0],
      slug: 'server-rendering',
      taxonomy: {
        category: { key: 'architecture', label: 'Architecture' },
        tags: [{ key: 'ssr', label: 'Rendu côté serveur' }],
      },
    } as const;
    expect(ContentSnapshotSchema.parse({ ...snapshot, articles: [article] }).articles).toEqual([
      article,
    ]);
    expect(ContentSnapshotSchema.parse(snapshot).articles).toBeUndefined();
  });

  it('reads the phone capture of a cover and rejects a malformed one', (): void => {
    const [first] = snapshot.projects;
    const cover = {
      src: '/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f.webp',
      small: null,
      width: 1600,
      height: 900,
      alt: 'Accueil',
    } as const;
    const phone = {
      src: '/media/3f2b8c1e-7a4d-4e2f-9b1a-0c5d6e7f8a90.webp',
      small: null,
      width: 780,
      height: 1688,
      alt: 'Accueil sur mobile',
    } as const;
    const read = (value: unknown): ReturnType<typeof ContentSnapshotSchema.safeParse> =>
      ContentSnapshotSchema.safeParse({ ...snapshot, projects: [{ ...first, cover: value }] });
    expect(read({ ...cover, phone }).data?.projects[0]?.cover).toEqual({ ...cover, phone });
    expect(read(cover).data?.projects[0]?.cover).toEqual(cover);
    expect(read({ ...cover, phone: { ...phone, src: 'phone.png' } }).success).toBe(false);
  });

  it('rejects a malformed tech key', (): void => {
    const broken: typeof snapshot = structuredClone<typeof snapshot>(snapshot);
    broken.projects = broken.projects.map((project) => ({ ...project, techs: ['Vue.js'] }));
    expect(ContentSnapshotSchema.safeParse(broken).success).toBe(false);
  });

  it('reads the FAQ in its order and rejects an empty answer', (): void => {
    expect(ContentSnapshotSchema.parse(snapshot).faq.map((e): string => e.id)).toEqual([
      'availability',
      'contact',
    ]);
    const broken: typeof snapshot = structuredClone<typeof snapshot>(snapshot);
    broken.faq = broken.faq.map((entry) => ({ ...entry, answer: '' }));
    expect(ContentSnapshotSchema.safeParse(broken).success).toBe(false);
  });

  it('reads the maintenance state and rejects a message over 500 characters', (): void => {
    const on: typeof snapshot = structuredClone<typeof snapshot>(snapshot);
    on.maintenance = { enabled: true, message: 'Retour à 14 h.' };
    expect(ContentSnapshotSchema.parse(on).maintenance).toEqual(on.maintenance);
    on.maintenance = { enabled: true, message: 'a'.repeat(501) };
    expect(ContentSnapshotSchema.safeParse(on).success).toBe(false);
  });

  it('reads the site settings and ignores a text key it does not know', (): void => {
    expect(ContentSnapshotSchema.parse(snapshot).site).toEqual(snapshot.site);
    const newer: unknown = {
      ...snapshot,
      site: { ...snapshot.site, copy: { ...snapshot.site.copy, 'hero.later': 'Plus tard' } },
    };
    expect(ContentSnapshotSchema.parse(newer).site.copy).toEqual(snapshot.site.copy);
    const broken: unknown = {
      ...snapshot,
      site: { ...snapshot.site, copy: { 'hero.hello': '' } },
    };
    expect(ContentSnapshotSchema.safeParse(broken).success).toBe(false);
  });

  it('accepts a PDF of the media directory as CV, or none', (): void => {
    const parse = (cv: unknown): boolean =>
      ContentSnapshotSchema.safeParse({ ...snapshot, site: { ...snapshot.site, cv } }).success;
    expect(parse(null)).toBe(true);
    expect(parse({ ...snapshot.site.cv, bytes: 0 })).toBe(false);
    expect(parse({ ...snapshot.site.cv, url: snapshot.site.socialImage.src })).toBe(false);
  });

  it('allows an empty category label in a preview only', (): void => {
    const article: Record<string, unknown> = {
      ...snapshot.projects[0],
      taxonomy: { category: { key: 'uncategorized', label: '' }, tags: [] },
    };
    expect(ArticlePreviewDtoSchema.safeParse(article).success).toBe(true);
    expect(ArticleDtoSchema.safeParse(article).success).toBe(false);
    expect(ArticlePreviewDtoSchema.safeParse({ ...article, title: '' }).success).toBe(false);
  });

  it('rejects an unpublished locale', (): void => {
    expect(ContentSnapshotQuerySchema.safeParse({ locale: 'de' }).success).toBe(false);
  });
});

describe('ContentSnapshotSchema backward compatibility', (): void => {
  it('reads a snapshot written before the public links as having none', (): void => {
    const older: Record<string, unknown> = structuredClone(snapshot);
    const profile: Partial<typeof snapshot.profile> = structuredClone(snapshot.profile);
    delete profile.links;
    older['profile'] = profile;
    expect(ContentSnapshotSchema.parse(older).profile.links).toEqual([]);
  });

  it('reads a snapshot written before the FAQ as having none', (): void => {
    const older: Partial<typeof snapshot> = structuredClone(snapshot);
    delete older.faq;
    expect(ContentSnapshotSchema.parse(older).faq).toEqual([]);
  });

  it('reads a snapshot written before the maintenance mode as disabled', (): void => {
    const older: Partial<typeof snapshot> = structuredClone(snapshot);
    delete older.maintenance;
    expect(ContentSnapshotSchema.parse(older).maintenance).toEqual({ enabled: false, message: '' });
  });

  it('reads a snapshot written before the site settings as the untouched site', (): void => {
    const older: Partial<typeof snapshot> = structuredClone(snapshot);
    delete older.site;
    const site: ContentSnapshot['site'] = ContentSnapshotSchema.parse(older).site;
    expect(site.sections.map(({ key }): string => key)).toEqual([
      'projects',
      'skills',
      'about',
      'journey',
      'faq',
      'contact',
    ]);
    expect(site.sections.every((section): boolean => section.visible && !section.title)).toBe(true);
    expect(site).toMatchObject({
      copy: {},
      heroTechs: [],
      socialImage: null,
      cv: null,
      availability: null,
    });
  });

  it('reads site settings written before the CV as having none', (): void => {
    const site: Partial<typeof snapshot.site> = structuredClone(snapshot.site);
    delete site.cv;
    expect(ContentSnapshotSchema.parse({ ...snapshot, site }).site.cv).toBeNull();
  });

  it('requires the legal documents', (): void => {
    const older: Partial<typeof snapshot> = structuredClone(snapshot);
    delete older.legal;
    expect(ContentSnapshotSchema.safeParse(older).success).toBe(false);
  });
});
