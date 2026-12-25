import { Injectable, LOCALE_ID, computed, inject, type Signal } from '@angular/core';
import type { ContentSnapshot } from '@vfortin/content-contracts';
import type {
  ArticleTerm,
  LegalDocument,
  LegalDocumentKind,
  ProjectArticle,
  EditorialArticle,
  SiteContent,
  SiteMaintenance,
  SiteSection,
  SiteSectionKey,
  SiteSettings,
} from '@vfortin/content-web-model';
import { toSiteContent } from '@internal/content-web-data-access/lib/adapters/content/content.adapter';
import type { ContentSnapshots } from '@internal/content-web-data-access/lib/models/content-snapshots/content-snapshots.type';
import type { ProjectNeighbours } from '@internal/content-web-data-access/lib/models/project-neighbours/project-neighbours.interface';
import { SiteCopyService } from '@internal/content-web-data-access/lib/services/site-copy/site-copy.service';
import { SiteLinksService } from '@internal/content-web-data-access/lib/services/site-links/site-links.service';
import { SiteSectionsService } from '@internal/content-web-data-access/lib/services/site-sections/site-sections.service';
import { CONTENT_SNAPSHOT_VALIDATOR } from '@internal/content-web-data-access/lib/tokens/content-snapshot/content-snapshot-validator.token';
import { CONTENT_SNAPSHOTS } from '@internal/content-web-data-access/lib/tokens/content-snapshot/content-snapshots.token';
import { articleOrder } from '@internal/content-web-data-access/lib/utils/article-order/article-order.utils';
import { localeOf } from '@internal/content-web-data-access/lib/utils/site-locale/site-locale.utils';

type Publication = EditorialArticle & { readonly kind: 'project' | 'article' };

/** Link to the CV of the owner: its words, and the name that announces its format and its size after them. */
interface CvLink {
  readonly href: string;
  readonly label: string;
  readonly name: string;
}

/** Bytes of a kilobyte and of a megabyte, as the administration counts them. */
const KILOBYTE: number = 1_000;
const MEGABYTE: number = 1_000_000;

/**
 * Service SiteContentService
 * @class SiteContentService
 *
 * @description
 * Exposes synchronous, read-only view models from the prerender snapshot for the active locale; snapshots are validated during server rendering (D10).
 */
@Injectable({ providedIn: 'root' })
export class SiteContentService {
  // #region Properties
  /**
   * Property content
   * @readonly
   *
   * @description
   * Projected public content snapshot selected from the active locale.
   *
   * @type {SiteContent}
   */
  private readonly content: SiteContent;

  /**
   * Property articles
   * @readonly
   *
   * @description
   * Project articles kept in the order used by previous and next article navigation.
   *
   * @type {readonly ProjectArticle[]}
   */
  private readonly articles: readonly ProjectArticle[];
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Selects the locale snapshot, applies the optional server validator, and prepares the public projection and article order.
   */
  public constructor() {
    const locale: SiteContent['locale'] = localeOf(inject<string>(LOCALE_ID));
    const snapshot: unknown = inject<ContentSnapshots>(CONTENT_SNAPSHOTS)[locale];

    // Validated at prerender time (an invalid snapshot breaks the build); the browser reads the same files.
    const validate: (value: unknown) => ContentSnapshot =
      inject<(value: unknown) => ContentSnapshot>(CONTENT_SNAPSHOT_VALIDATOR, { optional: true }) ??
      ((value: unknown): ContentSnapshot => value as ContentSnapshot);
    this.content = toSiteContent(validate(snapshot));
    this.articles = articleOrder(this.content.projects);
    // The layout reads the links without the snapshot (error pages): hand them over once read.
    inject<SiteLinksService>(SiteLinksService).publish(this.content.profile.links);
    inject<SiteCopyService>(SiteCopyService).publish(this.content.site);
    const { site, projects, skills, profile, timeline, faq }: SiteContent = this.content;
    const filled: Readonly<Record<SiteSectionKey, boolean>> = {
      projects: projects.length > 0,
      // The technologies of the home page come from the projects while the owner lists none.
      skills:
        skills.length > 0 ||
        projects.some(
          ({ techs, taxonomy }: ProjectArticle): boolean =>
            techs.length > 0 || (taxonomy?.tags ?? []).length > 0,
        ),
      // Both about texts are mandatory in the administration: only the facts tell an unfilled profile.
      about: profile.facts.length > 0,
      journey: timeline.length > 0,
      faq: faq.length > 0,
      // Always shown, and last: the list leaves it out.
      contact: false,
    };
    inject<SiteSectionsService>(SiteSectionsService).publish(
      site.sections
        .filter(({ key, visible }: SiteSection): boolean => visible && filled[key])
        .map(({ key }: SiteSection): SiteSectionKey => key),
      filled.faq,
    );
  }
  // #endregion

  // #region Properties
  /**
   * Property profile
   * @readonly
   *
   * @description
   * Computed view of the active locale's profile copy.
   *
   * @type {Signal<Profile>}
   */
  public readonly profile: Signal<SiteContent['profile']> = computed<SiteContent['profile']>(
    () => this.content.profile,
  );

  /** Published editorial content in snapshot order. */
  public readonly editorialArticles: Signal<readonly EditorialArticle[]> = computed(
    () => this.content.articles ?? [],
  );

  /** Finds editorial content by its stable public slug. */
  public article(slug: string): EditorialArticle | null {
    return this.editorialArticles().find((article) => article.slug === slug) ?? null;
  }

  public readonly projects: Signal<readonly ProjectArticle[]> = computed<readonly ProjectArticle[]>(
    (): readonly ProjectArticle[] => this.content.projects,
  );

  /** The public category for case studies, independent of editorial taxonomy. */
  public readonly projectCategory: ArticleTerm = {
    key: 'projects',
    label: $localize`:@@section.projects:Projets`,
  };

  /** Editorial articles and case studies share one public collection. */
  public readonly publications: Signal<readonly Publication[]> = computed(() => [
    ...this.editorialArticles().map((article): Publication => ({
      ...article,
      kind: 'article',
      taxonomy: {
        ...article.taxonomy,
        category:
          article.taxonomy.category.key === this.projectCategory.key
            ? this.projectCategory
            : article.taxonomy.category,
      },
    })),
    ...this.projects().map((project): Publication => ({
      ...project,
      kind: 'project',
      taxonomy: { category: this.projectCategory, tags: project.taxonomy?.tags ?? [] },
    })),
  ]);

  /** Resolves a canonical detail URL across both publication kinds. */
  public publication(slug: string): Publication | null {
    return this.publications().find((publication) => publication.slug === slug) ?? null;
  }

  /**
   * Property featuredProject
   * @readonly
   *
   * @description
   * First featured project, or `null` when no project is marked featured.
   *
   * @type {Signal<ProjectArticle | null>}
   */
  public readonly featuredProject: Signal<ProjectArticle | null> = computed<ProjectArticle | null>(
    (): ProjectArticle | null =>
      this.content.projects.find((p: ProjectArticle): boolean => p.featured) ?? null,
  );

  /**
   * Property otherProjects
   * @readonly
   *
   * @description
   * Projects not included in the featured group, preserving snapshot order.
   *
   * @type {Signal<readonly ProjectArticle[]>}
   */
  public readonly otherProjects: Signal<ProjectArticle[]> = computed<ProjectArticle[]>(
    (): ProjectArticle[] =>
      this.content.projects.filter(
        (p: ProjectArticle): boolean => p.slug !== this.featuredProject()?.slug,
      ),
  );

  /**
   * Property timeline
   * @readonly
   *
   * @description
   * Computed view of the active locale's education and experience entries.
   *
   * @type {Signal<readonly TimelineStep[]>}
   */
  public readonly timeline: Signal<SiteContent['timeline']> = computed<SiteContent['timeline']>(
    () => this.content.timeline,
  );

  /**
   * Property skills
   * @readonly
   *
   * @description
   * Computed view of the active locale's skill columns.
   *
   * @type {Signal<readonly SkillColumn[]>}
   */
  public readonly skills: Signal<SiteContent['skills']> = computed<SiteContent['skills']>(
    () => this.content.skills,
  );

  /**
   * Property faq
   * @readonly
   *
   * @description
   * Computed view of the active locale's questions, in editorial order.
   *
   * @type {Signal<readonly FaqEntry[]>}
   */
  public readonly faq: Signal<SiteContent['faq']> = computed<SiteContent['faq']>(
    () => this.content.faq,
  );

  /**
   * Property maintenance
   * @readonly
   *
   * @description
   * Maintenance state of the request's snapshot; the shell's maintenance route matches on it.
   *
   * @type {Signal<SiteMaintenance>}
   */
  public readonly maintenance: Signal<SiteMaintenance> = computed<SiteMaintenance>(
    (): SiteMaintenance => this.content.maintenance,
  );

  /**
   * Property site
   * @readonly
   *
   * @description
   * Computed view of the owner's settings of the public site for the active locale.
   *
   * @type {Signal<SiteSettings>}
   */
  public readonly site: Signal<SiteSettings> = computed<SiteSettings>(
    (): SiteSettings => this.content.site,
  );

  /**
   * Property cv
   * @readonly
   *
   * @description
   * Link to the CV that the owner published (D62), or `null` without one.
   *
   * @type {Signal<CvLink | null>}
   */
  public readonly cv: Signal<CvLink | null> = computed<CvLink | null>((): CvLink | null => {
    const { cv }: SiteSettings = this.content.site;
    if (cv === null) return null;
    const large: boolean = cv.bytes >= MEGABYTE;
    const size: string = new Intl.NumberFormat(this.content.locale, {
      style: 'unit',
      unit: large ? 'megabyte' : 'kilobyte',
      maximumFractionDigits: large ? 1 : 0,
    }).format(large ? cv.bytes / MEGABYTE : Math.max(1, cv.bytes / KILOBYTE));
    const label: string = $localize`:@@cv.open:Voir mon CV`;
    return {
      href: cv.url,
      label,
      name: $localize`:@@cv.details:${label}:label: (PDF, ${size}:size:)`,
    };
  });

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Locale represented by the loaded snapshot.
   *
   * @type {Signal<SiteLocale>}
   */
  public readonly locale: Signal<SiteContent['locale']> = computed<SiteContent['locale']>(
    () => this.content.locale,
  );
  // #endregion

  // #region Methods
  /**
   * Method legal
   * @method legal
   *
   * @description
   * Returns the legal notice or the privacy policy of the active locale.
   *
   * @param {LegalDocumentKind} kind - Document.
   *
   * @returns {LegalDocument} Legal document.
   */
  public legal(kind: LegalDocumentKind): LegalDocument {
    return this.content.legal[kind];
  }

  /**
   * Method project
   * @method project
   *
   * @description
   * Finds one public project article by its stable route slug.
   *
   * @param {string} slug - Project slug from the public route.
   *
   * @returns {ProjectArticle | null} Matching article, or `null` when the slug is absent.
   */
  public project(slug: string): ProjectArticle | null {
    return this.content.projects.find((p: ProjectArticle): boolean => p.slug === slug) ?? null;
  }

  /**
   * Method neighbours
   * @method neighbours
   *
   * @description
   * Resolves adjacent case studies in article order, wrapping at either end; returns `null` for an unknown slug or fewer than two articles.
   *
   * @param {string} slug - Current article slug.
   *
   * @returns {ProjectNeighbours | null} Adjacent articles when navigation is possible.
   */
  public neighbours(
    slug: string,
    collection: 'projects' | 'articles' = 'projects',
  ): ProjectNeighbours | null {
    const list: readonly ProjectArticle[] =
      collection === 'articles' ? this.editorialArticles() : this.articles;
    const index: number = list.findIndex((p: ProjectArticle): boolean => p.slug === slug);
    if (index < 0 || list.length < 2) {
      return null;
    }
    const previous: ProjectArticle | undefined = list[(index - 1 + list.length) % list.length];
    const next: ProjectArticle | undefined = list[(index + 1) % list.length];
    return previous && next ? { previous, next } : null;
  }
  // #endregion
}
