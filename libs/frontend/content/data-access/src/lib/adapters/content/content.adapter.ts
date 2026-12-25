import type {
  ArticlePreviewDto,
  ContentSnapshot,
  FaqEntryDto,
  ProjectDto,
  TimelineEntryDto,
} from '@vfortin/content-contracts';
import type {
  EditorialArticle,
  FaqEntry,
  ProjectArticle,
  ProjectImage,
  SiteContent,
  SiteMaintenance,
  TimelineStep,
} from '@vfortin/content-web-model';
import { toArticle } from '@internal/content-web-data-access/lib/adapters/article/article.adapter';
import { toLegalDocument } from '@internal/content-web-data-access/lib/adapters/legal-document/legal-document.adapter';
import { toSiteSettings } from '@internal/content-web-data-access/lib/adapters/site-settings/site-settings.adapter';
import { toSiteLinks } from '@internal/content-web-data-access/lib/adapters/site-link/site-link.adapter';

/**
 * Function yearOf
 *
 * @description
 * Converts a calendar year and one-based month into the decimal-year axis used by timeline layout.
 *
 * @param {{ year: number; month: number }} value - Calendar position from the content API.
 *
 * @returns {number} Decimal year with each month occupying one twelfth of a year.
 */
const yearOf: (value: { year: number; month: number }) => number = (value: {
  year: number;
  month: number;
}): number => value.year + (value.month - 1) / 12;

/**
 * Function dateLabel
 *
 * @description
 * Builds the localized period of a timeline entry: its years, its months when it stays within a part of
 * one year, and the start year alone while ongoing.
 *
 * @param {TimelineEntryDto} entry - Validated timeline entry from the content contract.
 * @param {SiteContent['locale']} locale - Locale that controls the ongoing-period wording.
 *
 * @returns {string} Localized period of the entry.
 */
function dateLabel(entry: TimelineEntryDto, locale: SiteContent['locale']): string {
  if (entry.end === null) {
    return locale === 'en' ? `Since ${entry.start.year}` : `Depuis ${entry.start.year}`;
  }
  if (entry.start.year !== entry.end.year) return `${entry.start.year} – ${entry.end.year}`;
  if (entry.start.month === 1 && entry.end.month === 12) return String(entry.start.year);
  const months: Intl.DateTimeFormat = new Intl.DateTimeFormat(locale, {
    month: 'long',
    timeZone: 'UTC',
  });
  const [start, end]: string[] = [entry.start, entry.end].map((value): string =>
    months.format(Date.UTC(value.year, value.month - 1)),
  );
  return start === end ? `${start} ${entry.end.year}` : `${start} – ${end} ${entry.end.year}`;
}

/**
 * Function toTimelineStep
 *
 * @description
 * Projects a validated timeline entry into the public view model, extending an ongoing entry to the end of the current year.
 *
 * @param {TimelineEntryDto} entry - Validated timeline entry from the content contract.
 * @param {SiteContent['locale']} locale - Locale used to build its date label.
 *
 * @returns {TimelineStep} Timeline view model with decimal-year axis positions.
 */
function toTimelineStep(entry: TimelineEntryDto, locale: SiteContent['locale']): TimelineStep {
  return {
    id: entry.id,
    kind: entry.kind,
    title: entry.title,
    place: entry.place,
    description: entry.description,
    dateLabel: dateLabel(entry, locale),
    start: yearOf(entry.start),
    // An ongoing step extends to the end of the current year on the axis.
    end: entry.end === null ? new Date().getFullYear() + 1 : yearOf(entry.end) + 1 / 12,
    techs: entry.techs,
    logo: entry.logo === undefined ? null : { ...entry.logo, alt: '' },
  };
}

/**
 * Function coverImages
 *
 * @description
 * Splits the cover of a snapshot into the cover image and its phone capture, `null` when absent.
 *
 * @param {ProjectDto['cover']} dto - Validated cover, or `null`.
 *
 * @returns {{ cover: ProjectImage | null; phone: ProjectImage | null }} Images of the project.
 */
function coverImages(dto: ProjectDto['cover']): {
  cover: ProjectImage | null;
  phone: ProjectImage | null;
} {
  if (dto === null) return { cover: null, phone: null };
  const { phone, ...cover } = dto;
  return { cover, phone: phone ?? null };
}

/**
 * Function toProjectArticle
 *
 * @description
 * Projects a validated project DTO into its public article model and derives a display label from any external site URL.
 *
 * @param {ProjectDto} dto - Validated project data returned by the content contract.
 *
 * @returns {ProjectArticle} Public project article, its document split into an introduction and sections.
 */
function toProjectArticle(dto: ProjectDto): ProjectArticle {
  return {
    slug: dto.slug,
    title: dto.title,
    summary: dto.summary,
    periodLabel: dto.periodLabel,
    techs: dto.techs,
    featured: dto.featured,
    lead: dto.lead,
    client: dto.client,
    role: dto.role,
    place: dto.place,
    site:
      dto.siteUrl === null
        ? null
        : { url: dto.siteUrl, label: new URL(dto.siteUrl).hostname.replace(/^www\./, '') },
    ...coverImages(dto.cover),
    ...(dto.taxonomy === undefined ? {} : { taxonomy: dto.taxonomy }),
    seo: {
      title: dto.seo.title,
      description: dto.seo.description,
      // Only the prerender validates the snapshot (D10); a raw snapshot given to
      // `provideContentSnapshots` without the keywords field reads as having none.
      keywords: (dto.seo as Partial<ProjectDto['seo']>).keywords ?? [],
    },
    ...toArticle(dto.article),
  };
}

/**
 * Function toEditorialArticle
 *
 * @description
 * Projects a classified publication: an article of the snapshot, or the preview of any publication
 * (D62), so both show the same view.
 *
 * @param {ArticlePreviewDto} dto - Article of the snapshot or preview.
 *
 * @returns {EditorialArticle} Public article with its taxonomy.
 */
export function toEditorialArticle(dto: ArticlePreviewDto): EditorialArticle {
  return { ...toProjectArticle(dto), taxonomy: dto.taxonomy };
}

/**
 * Constant ONLINE
 *
 * @description
 * Maintenance state of a snapshot that carries none: the site is online.
 */
const ONLINE: SiteMaintenance = { enabled: false, message: '' };

/**
 * Function toSiteContent
 *
 * @description
 * Maps a contract-validated snapshot into public view models; callers must validate untrusted snapshot data before this projection.
 *
 * @param {ContentSnapshot} snapshot - Content snapshot that has already passed contract validation.
 *
 * @returns {SiteContent} Locale-specific content consumed by public sections and pages.
 */
export function toSiteContent(snapshot: ContentSnapshot): SiteContent {
  return {
    locale: snapshot.locale,
    revision: snapshot.revision,
    profile: { ...snapshot.profile, links: toSiteLinks(snapshot.profile.links) },
    projects: snapshot.projects.map(toProjectArticle),
    articles: (snapshot.articles ?? []).map(toEditorialArticle),
    timeline: snapshot.timeline.map((entry): TimelineStep =>
      toTimelineStep(entry, snapshot.locale),
    ),
    skills: snapshot.skills,
    // Only the prerender validates the snapshot (D10), which defaults the FAQ to none; a raw
    // snapshot written before the FAQ reads the same way.
    faq: ((snapshot as Partial<ContentSnapshot>).faq ?? []).map((entry: FaqEntryDto): FaqEntry => ({
      id: entry.id,
      question: entry.question,
      answer: entry.answer,
    })),
    legal: {
      notice: toLegalDocument(snapshot.legal.notice),
      privacy: toLegalDocument(snapshot.legal.privacy),
    },
    // Defaulted by the validation too; a raw snapshot written before the maintenance mode is online.
    maintenance: { ...((snapshot as Partial<ContentSnapshot>).maintenance ?? ONLINE) },
    site: toSiteSettings((snapshot as Partial<ContentSnapshot>).site),
  };
}
