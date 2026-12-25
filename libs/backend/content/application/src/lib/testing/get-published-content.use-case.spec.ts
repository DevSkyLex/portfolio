import {
  FaqEntry,
  LegalDocument,
  type LegalDocumentKind,
  LocalizedText,
  MaintenanceMode,
  Period,
  type Profile,
  Article,
  ProjectPeriod,
  type ArticleProps,
  ArticleSeo,
  SiteSettings,
  type SkillGroup,
  Slug,
  TimelineEntry,
  type TimelineKind,
} from '@vfortin/content-domain';
import type {
  ContentRepository,
  ContentSnapshotReader,
  MediaRecord,
} from '@internal/content-application/lib/ports/content/content.ports';
import {
  GetPublishedContent,
  type PublishedContent,
} from '@internal/content-application/lib/use-cases/get-published-content/get-published-content.use-case';
import { articleDoc, mediaRecord } from '@internal/content-application/lib/testing/content.fakes';

/**
 * Constant t
 *
 * @description
 * Creates French-only localized text for the published-content use-case fixtures.
 *
 * @param {string} fr - French source value.
 * @returns {LocalizedText} Domain localized text.
 */
const t: (fr: string) => LocalizedText = (fr: string): LocalizedText =>
  LocalizedText.of('test', { fr });

/**
 * Function project
 *
 * @description
 * Builds a minimal valid project with the requested status, display position, cover and figures.
 *
 * @param {string} slug - Article identifier and public slug.
 * @param {number} position - Display-order position.
 * @param {ArticleProps['status']} status - Visibility state.
 * @param {string | null} cover - Media of the cover, or `null`.
 * @param {readonly string[]} figures - Media of the French figures.
 * @returns {Article} Rehydrated project aggregate.
 */
function project(
  slug: string,
  position: number,
  status: ArticleProps['status'],
  cover: string | null = null,
  figures: readonly string[] = [],
): Article {
  return Article.rehydrate({
    id: slug,
    slug: Slug.of(slug),
    title: t(slug),
    summary: t('s'),
    lead: t('l'),
    period: ProjectPeriod.of({ start: { year: 2026, month: null }, end: null }),
    client: t('c'),
    role: t('r'),
    place: t('p'),
    siteUrl: null,
    techs: [],
    featured: false,
    position,
    status,
    version: 1,
    article: { fr: articleDoc('§', figures) },
    cover: cover === null ? null : { media: cover, alt: { fr: 'Couverture' } },
    seo: ArticleSeo.empty(),
  });
}

/**
 * Function entry
 *
 * @description
 * Builds a timeline entry whose years map to September starts and June ends.
 *
 * @param {string} id - Timeline identifier and title.
 * @param {number} start - Starting calendar year.
 * @param {number | null} end - Ending calendar year, or `null` for an ongoing entry.
 * @param {number} position - Position within its kind.
 * @param {TimelineKind} kind - Kind of the entry.
 * @param {string | null} logo - Media identifier of its logo.
 * @returns {TimelineEntry} Validated domain timeline entry.
 */
function entry(
  id: string,
  start: number,
  end: number | null,
  position: number = 0,
  kind: TimelineKind = 'education',
  logo: string | null = null,
): TimelineEntry {
  return TimelineEntry.rehydrate({
    id,
    kind,
    title: t(id),
    place: t('Ville-Exemple'),
    description: t('d'),
    period: Period.of({ year: start, month: 9 }, end === null ? null : { year: end, month: 6 }),
    techs: [],
    logo,
    position,
    version: 1,
  });
}

/**
 * Class InMemoryContentRepository
 * @class InMemoryContentRepository
 *
 * @description
 * Test double for content reads that also counts project-list reads to observe use-case caching.
 */
class InMemoryContentRepository implements ContentRepository, ContentSnapshotReader {
  // #region Properties
  /**
   * Property maintenance
   *
   * @description
   * Maintenance setting returned by `loadMaintenance`.
   */
  public maintenance: MaintenanceMode = MaintenanceMode.initial();

  /**
   * Property settings
   *
   * @description
   * Site settings of the revision.
   */
  public settings: SiteSettings = SiteSettings.initial();

  /**
   * Property revision
   *
   * @description
   * Revision returned by the fake repository and changed by cache invalidation tests.
   */
  public revision: number = 7;

  /**
   * Property reads
   *
   * @description
   * Count of project-list reads used to verify whether cached content was reused.
   */
  public reads: number = 0;

  /**
   * Property mediaRequests
   *
   * @description
   * Identifiers requested from `loadMedia`, per call.
   */
  public readonly mediaRequests: (readonly string[])[] = [];
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores collection fixtures served by this repository double.
   *
   * @param {Article[]} projects - Projects returned by `listArticles`.
   * @param {TimelineEntry[]} timeline - Entries returned by `listTimeline`.
   * @param {SkillGroup[]} skills - Groups returned by `listSkillGroups`.
   * @param {MediaRecord[]} media - Media returned by `loadMedia`.
   * @param {FaqEntry[]} faq - Entries returned by `listFaq`.
   */
  public constructor(
    private readonly projects: Article[],
    private readonly timeline: TimelineEntry[],
    private readonly skills: SkillGroup[],
    private readonly media: MediaRecord[] = [],
    private readonly faq: FaqEntry[] = [],
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method loadProfile
   * @method loadProfile
   *
   * @description
   * Resolves a minimal profile fixture for the published-content read.
   *
   * @returns {Promise<Profile>} Fixed profile fixture.
   */
  public loadProfile(): Promise<Profile> {
    return Promise.resolve({
      heroIntro: t('h'),
      aboutStatement: t('a'),
      aboutLead: t('l'),
      facts: [],
      links: [],
      version: 1,
    });
  }

  /**
   * Method loadLegalDocuments
   * @method loadLegalDocuments
   *
   * @description
   * Resolves both legal documents with one paragraph per language.
   *
   * @returns {Promise<Readonly<Record<LegalDocumentKind, LegalDocument>>>} Documents by kind.
   */
  public loadLegalDocuments(): Promise<Readonly<Record<LegalDocumentKind, LegalDocument>>> {
    const legal: (kind: LegalDocumentKind) => LegalDocument = (
      kind: LegalDocumentKind,
    ): LegalDocument =>
      LegalDocument.rehydrate({
        kind,
        body: { fr: articleDoc(kind), en: articleDoc(kind) },
        updatedAt: new Date('2026-11-02T12:00:00Z'),
        version: 1,
      });
    return Promise.resolve({ notice: legal('notice'), privacy: legal('privacy') });
  }

  /**
   * Method listArticles
   * @method listArticles
   *
   * @description
   * Counts the read and resolves the configured project fixtures.
   *
   * @returns {Promise<Article[]>} Stored project fixtures.
   */
  public listArticles(): Promise<Article[]> {
    this.reads++;
    return Promise.resolve(this.projects);
  }

  /**
   * Method listTimeline
   * @method listTimeline
   *
   * @description
   * Resolves the configured timeline fixtures.
   *
   * @returns {Promise<TimelineEntry[]>} Stored timeline fixtures.
   */
  public listTimeline(): Promise<TimelineEntry[]> {
    return Promise.resolve(this.timeline);
  }

  /**
   * Method listFaq
   * @method listFaq
   *
   * @description
   * Resolves the configured FAQ fixtures.
   *
   * @returns {Promise<FaqEntry[]>} Stored FAQ fixtures.
   */
  public listFaq(): Promise<FaqEntry[]> {
    return Promise.resolve(this.faq);
  }

  /**
   * Method listSkillGroups
   * @method listSkillGroups
   *
   * @description
   * Resolves the configured skill-group fixtures.
   *
   * @returns {Promise<SkillGroup[]>} Stored skill-group fixtures.
   */
  public listSkillGroups(): Promise<SkillGroup[]> {
    return Promise.resolve(this.skills);
  }

  /**
   * Method loadMedia
   * @method loadMedia
   *
   * @description
   * Records the requested identifiers and resolves the matching media fixtures.
   *
   * @param {readonly string[]} ids - Requested media.
   * @returns {Promise<MediaRecord[]>} Media found.
   */
  public loadMedia(ids: readonly string[]): Promise<MediaRecord[]> {
    this.mediaRequests.push(ids);
    return Promise.resolve(
      this.media.filter((record: MediaRecord): boolean => ids.includes(record.id)),
    );
  }

  /**
   * Method currentRevision
   * @method currentRevision
   *
   * @description
   * Resolves the mutable revision value used by the cache check.
   *
   * @returns {Promise<number>} Configured content revision.
   */
  public currentRevision(): Promise<number> {
    return Promise.resolve(this.revision);
  }

  /**
   * Method loadMaintenance
   * @method loadMaintenance
   *
   * @description
   * Resolves the mutable maintenance setting.
   *
   * @returns {Promise<MaintenanceMode>} Configured setting.
   */
  public loadMaintenance(): Promise<MaintenanceMode> {
    return Promise.resolve(this.maintenance);
  }

  /** Returns the site settings held by the fake. */
  public loadSiteSettings(): Promise<SiteSettings> {
    return Promise.resolve(this.settings);
  }

  /**
   * Method read
   * @method read
   * @template T - Value produced by the callback.
   *
   * @description
   * Runs the query callback against this same fake repository.
   *
   * @param {(content: ContentRepository) => Promise<T>} work - Query callback.
   * @returns {Promise<T>} Callback result.
   */
  public read<T>(work: (content: ContentRepository) => Promise<T>): Promise<T> {
    return work(this);
  }
  // #endregion
}

describe('GetPublishedContent', (): void => {
  it('keeps only published projects, in their order', async (): Promise<void> => {
    const repository: InMemoryContentRepository = new InMemoryContentRepository(
      [
        project('crm', 2, 'published'),
        project('draft', 0, 'draft'),
        project('library-trails', 1, 'published'),
      ],
      [],
      [],
    );
    const content: PublishedContent = await new GetPublishedContent(repository).execute();
    expect(content.articles.map((p: Article): string => p.slug.value)).toEqual([
      'library-trails',
      'crm',
    ]);
    expect(content.revision).toBe(7);
  });

  it('reads the legal documents with the rest of the content', async (): Promise<void> => {
    const content: PublishedContent = await new GetPublishedContent(
      new InMemoryContentRepository([], [], []),
    ).execute();
    expect(content.legal.notice.kind).toBe('notice');
    expect(content.legal.privacy.kind).toBe('privacy');
  });

  it('loads the media of the published projects only', async (): Promise<void> => {
    const repository: InMemoryContentRepository = new InMemoryContentRepository(
      [
        project('crm', 0, 'published', 'cover', ['shot', 'cover']),
        project('draft', 1, 'draft', 'hidden', ['hidden-shot']),
      ],
      [],
      [],
      [mediaRecord('cover'), mediaRecord('shot'), mediaRecord('hidden')],
    );
    const content: PublishedContent = await new GetPublishedContent(repository).execute();
    expect(repository.mediaRequests).toEqual([['cover', 'shot']]);
    expect([...content.media.keys()]).toEqual(['cover', 'shot']);
  });

  it('loads the logos of the timeline with the media of the projects, each once', async (): Promise<void> => {
    const repository: InMemoryContentRepository = new InMemoryContentRepository(
      [project('crm', 0, 'published', 'cover')],
      [
        entry('bts', 2021, 2023, 0, 'education', 'logo'),
        entry('master', 2023, 2025, 1, 'education', 'cover'),
        entry('poste', 2025, null, 0, 'experience'),
      ],
      [],
      [mediaRecord('cover'), mediaRecord('logo'), mediaRecord('hidden')],
    );
    const content: PublishedContent = await new GetPublishedContent(repository).execute();
    expect(repository.mediaRequests).toEqual([['cover', 'logo']]);
    expect([...content.media.keys()]).toEqual(['cover', 'logo']);
  });

  it('reads the site settings with their revision and loads their social image', async (): Promise<void> => {
    const repository: InMemoryContentRepository = new InMemoryContentRepository(
      [project('crm', 0, 'published', 'cover')],
      [],
      [],
      [mediaRecord('cover'), mediaRecord('card')],
    );
    repository.settings = SiteSettings.rehydrate({
      ...SiteSettings.initial().snapshot(),
      socialImage: 'card',
      version: 2,
    });
    const useCase: GetPublishedContent = new GetPublishedContent(repository);
    const content: PublishedContent = await useCase.execute();
    expect(repository.mediaRequests).toEqual([['cover', 'card']]);
    expect(content.settings.version).toBe(2);
    repository.settings = SiteSettings.initial();
    expect((await useCase.execute()).settings.version).toBe(2);
    repository.revision++;
    expect((await useCase.execute()).settings.version).toBe(1);
  });

  it('orders the timeline by kind then date, whatever the position, and skills by position', async (): Promise<void> => {
    const skill: (id: string, position: number) => SkillGroup = (
      id: string,
      position: number,
    ): SkillGroup => ({
      id,
      domain: t(id),
      techs: [{ key: 'git', language: null }],
      usage: t('u'),
      position,
    });
    const repository: InMemoryContentRepository = new InMemoryContentRepository(
      [],
      [
        entry('poste', 2023, null, 0, 'experience'),
        entry('bts', 2021, 2023, 1),
        entry('master', 2024, 2026, 0),
      ],
      [skill('outils', 3), skill('front', 0)],
    );
    const content: PublishedContent = await new GetPublishedContent(repository).execute();
    // « master » holds position 0, yet « bts » started earlier.
    expect(content.timeline.map((e: TimelineEntry): string => e.id)).toEqual([
      'bts',
      'master',
      'poste',
    ]);
    expect(content.skills.map((s: SkillGroup): string => s.id)).toEqual(['front', 'outils']);
  });

  it('orders the FAQ by position', async (): Promise<void> => {
    const question: (id: string, position: number) => FaqEntry = (
      id: string,
      position: number,
    ): FaqEntry =>
      FaqEntry.rehydrate({ id, question: t(`${id} ?`), answer: t('r'), position, version: 1 });
    const content: PublishedContent = await new GetPublishedContent(
      new InMemoryContentRepository([], [], [], [], [question('contact', 1), question('dispo', 0)]),
    ).execute();
    expect(content.faq.map((e: FaqEntry): string => e.id)).toEqual(['dispo', 'contact']);
  });

  it('reuses the content while the revision does not change', async (): Promise<void> => {
    const repository: InMemoryContentRepository = new InMemoryContentRepository(
      [project('crm', 0, 'published')],
      [],
      [],
    );
    const useCase: GetPublishedContent = new GetPublishedContent(repository);
    const first: PublishedContent = await useCase.execute();
    await expect(useCase.execute()).resolves.toEqual(first);
    expect(repository.reads).toBe(1);
    repository.revision = 8;
    await expect(useCase.execute()).resolves.toMatchObject({ revision: 8 });
    expect(repository.reads).toBe(2);
  });

  it('reads the maintenance setting live, even while the revision does not change', async (): Promise<void> => {
    const repository: InMemoryContentRepository = new InMemoryContentRepository(
      [project('crm', 0, 'published')],
      [],
      [],
    );
    const useCase: GetPublishedContent = new GetPublishedContent(repository);
    expect((await useCase.execute()).maintenance.enabled).toBe(false);
    repository.maintenance = MaintenanceMode.rehydrate({
      enabled: true,
      message: { fr: 'Retour à 14 h.' },
      version: 2,
    });
    const content: PublishedContent = await useCase.execute();
    expect(content.maintenance.enabled).toBe(true);
    expect(content.maintenance.messageIn('en')).toBe('Retour à 14 h.');
    expect(content.revision).toBe(repository.revision);
    expect(repository.reads).toBe(1);
  });
});
