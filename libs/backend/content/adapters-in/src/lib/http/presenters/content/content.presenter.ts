import type { MediaRecord, PublishedContent } from '@vfortin/content-application';
import {
  type ContentLocale,
  type ArticleDto,
  type ContentSnapshot,
  ContentSnapshotSchema,
  type PublicArticleBlockDto,
  type PublicArticleDocumentDto,
  type PublicImageDto,
  type PublicLegalDocumentDto,
} from '@vfortin/content-contracts';
import {
  PROJECTS_CATEGORY,
  type ArticleBlock,
  type ArticleCover,
  type ArticleCoverImage,
  type ArticleDocument,
  type FaqEntry,
  type LegalDocument,
  type LocalizedArticleSeo,
  type LocalizedText,
  type ProfileFact,
  type ProfileLink,
  type Article,
  type ArticleProps,
  type PublicationTaxon,
  type SkillGroup,
  type SkillTech,
  type TimelineEntry,
} from '@vfortin/content-domain';
import { toPublicCodeBlock } from '@internal/content-adapters-in/lib/http/presenters/code-tokens/code-tokens.presenter';
import {
  toPublicFigure,
  toPublicImage,
} from '@internal/content-adapters-in/lib/http/presenters/media/media.presenter';
import { projectPeriodLabel } from '@internal/content-adapters-in/lib/http/presenters/project-period/project-period.presenter';

/**
 * Function publicArticle
 *
 * @description
 * Resolves the figures of a document to their public images and highlights its code blocks
 * (`toPublicCodeBlock`). A figure whose media is not stored
 * (which the revision check prevents) is left out rather than published broken; a document left
 * without blocks keeps one empty paragraph, as the editor does.
 *
 * @param {ArticleDocument} document - Document of the snapshot locale.
 * @param {ReadonlyMap<string, MediaRecord>} media - Stored media by identifier.
 * @returns {PublicArticleDocumentDto} Public document.
 */
function publicArticle(
  document: ArticleDocument,
  media: ReadonlyMap<string, MediaRecord>,
): PublicArticleDocumentDto {
  const content: PublicArticleBlockDto[] = document
    .toProps()
    .content.flatMap((block: ArticleBlock): PublicArticleBlockDto[] => {
      if (block.type === 'codeBlock') {
        return [toPublicCodeBlock(block)];
      }
      if (block.type !== 'figure') {
        return [block];
      }
      const record: MediaRecord | undefined = media.get(block.attrs.media);
      return record === undefined
        ? []
        : [
            {
              type: 'figure',
              attrs: toPublicFigure(record, block.attrs.alt, block.attrs.caption),
            },
          ];
    });
  return { type: 'doc', content: content.length > 0 ? content : [{ type: 'paragraph' }] };
}

/**
 * Constant PARIS_DAY
 *
 * @description
 * Formats an instant as its `YYYY-MM-DD` calendar date in Paris, the publisher's time zone, so that
 * a save at 00:30 in Paris is not dated the day before.
 */
const PARIS_DAY: Intl.DateTimeFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Function publicLegal
 *
 * @description
 * Projects a legal document into the snapshot locale; it has no figure, so no media is resolved.
 *
 * @param {LegalDocument} document - Legal document.
 * @param {ContentLocale} locale - Snapshot locale.
 * @returns {PublicLegalDocumentDto} Public document.
 */
function publicLegal(document: LegalDocument, locale: ContentLocale): PublicLegalDocumentDto {
  return {
    updatedOn: PARIS_DAY.format(document.updatedAt),
    document: publicArticle(document.body[locale], new Map()),
  };
}

/**
 * Type PublicCoverImage
 *
 * @description
 * Resolved picture of a cover with its alternative text in the snapshot locale.
 */
type PublicCoverImage = PublicImageDto & { alt: string };

/**
 * Function publicCoverImage
 *
 * @description
 * Resolves one picture of a cover with its alternative text, French being the fallback.
 *
 * @param {ArticleCoverImage | null | undefined} image - Picture, if any.
 * @param {ReadonlyMap<string, MediaRecord>} media - Stored media by identifier.
 * @param {ContentLocale} locale - Snapshot locale.
 * @returns {PublicCoverImage | null} Public picture, or `null` without one or without its media.
 */
function publicCoverImage(
  image: ArticleCoverImage | null | undefined,
  media: ReadonlyMap<string, MediaRecord>,
  locale: ContentLocale,
): PublicCoverImage | null {
  const record: MediaRecord | undefined = image == null ? undefined : media.get(image.media);
  return image == null || record === undefined
    ? null
    : { ...toPublicImage(record), alt: image.alt[locale] ?? image.alt.fr };
}

/**
 * Function publicCover
 *
 * @description
 * Resolves a cover and its phone capture, which is published only with the cover.
 *
 * @param {ArticleCover | null} cover - Domain cover.
 * @param {ReadonlyMap<string, MediaRecord>} media - Stored media by identifier.
 * @param {ContentLocale} locale - Snapshot locale.
 * @returns {ArticleDto['cover']} Public cover, or `null` without one or without its media.
 */
function publicCover(
  cover: ArticleCover | null,
  media: ReadonlyMap<string, MediaRecord>,
  locale: ContentLocale,
): ArticleDto['cover'] {
  const image: PublicCoverImage | null = publicCoverImage(cover, media, locale);
  if (image === null) {
    return null;
  }
  const phone: PublicCoverImage | null = publicCoverImage(cover?.phone, media, locale);
  return phone === null ? image : { ...image, phone };
}

/**
 * Function toContentSnapshot
 *
 * @description
 * Projects the published domain content into the requested API locale, with figures and covers
 * resolved to their public images, then validates the result against the shared snapshot contract
 * before it leaves the HTTP adapter.
 *
 * @param {PublishedContent} content - Consistent published content snapshot.
 * @param {ContentLocale} locale - Locale selected by the site build.
 * @returns {ContentSnapshot} Contract-validated public content DTO.
 */
export function toContentSnapshot(
  content: PublishedContent,
  locale: ContentLocale,
): ContentSnapshot {
  const t: (text: LocalizedText) => string = (text: LocalizedText): string => text.in(locale);

  const publicPublication = (article: Article): ArticleDto => {
    const p: ArticleProps = article.snapshot();
    const category: PublicationTaxon | null =
      article.taxonomy.category ?? (article.kind === 'project' ? PROJECTS_CATEGORY : null);
    if (category === null) throw new Error('Published article is missing its category.');
    const seo: LocalizedArticleSeo = p.seo.in(locale);
    return {
      slug: p.slug.value,
      title: t(p.title),
      summary: t(p.summary),
      lead: t(p.lead),
      periodLabel: projectPeriodLabel(p.period, locale),
      client: t(p.client),
      role: t(p.role),
      place: t(p.place),
      siteUrl: p.siteUrl,
      techs: [...p.techs],
      featured: p.featured,
      // A published project has both documents; French is the fallback of an English snapshot.
      article: publicArticle(p.article[locale] ?? p.article.fr, content.media),
      cover: publicCover(p.cover, content.media, locale),
      // Custom search values of this locale only; the page falls back on its own title, summary
      // and technologies.
      seo: { ...seo, keywords: [...seo.keywords] },
      taxonomy: {
        category: { key: category.key, label: t(category.label) },
        tags: article.taxonomy.tags.map((tag) => ({ key: tag.key, label: t(tag.label) })),
      },
    };
  };
  const publications: ArticleDto[] = content.articles.map(publicPublication);

  return ContentSnapshotSchema.parse({
    locale,
    revision: content.revision,
    profile: {
      heroIntro: t(content.profile.heroIntro),
      aboutStatement: t(content.profile.aboutStatement),
      aboutLead: t(content.profile.aboutLead),
      facts: content.profile.facts.map(
        (fact: ProfileFact): ContentSnapshot['profile']['facts'][number] => ({
          label: t(fact.label),
          value: t(fact.value),
        }),
      ),
      links: content.profile.links.map(
        (link: ProfileLink): ContentSnapshot['profile']['links'][number] => link.toProps(),
      ),
    },
    projects: publications.filter(
      (article) => article.taxonomy.category.key === PROJECTS_CATEGORY.key,
    ),
    articles: publications.filter(
      (article) => article.taxonomy.category.key !== PROJECTS_CATEGORY.key,
    ),
    timeline: content.timeline.map((entry: TimelineEntry): ContentSnapshot['timeline'][number] => ({
      id: entry.id,
      kind: entry.kind,
      title: t(entry.title),
      place: t(entry.place),
      description: t(entry.description),
      start: entry.period.start,
      end: entry.period.end,
      techs: [...entry.techs],
    })),
    skills: content.skills.map((group: SkillGroup): ContentSnapshot['skills'][number] => ({
      id: group.id,
      domain: t(group.domain),
      techs: group.techs.map(
        (tech: SkillTech): ContentSnapshot['skills'][number]['techs'][number] => ({
          key: tech.key,
          language: tech.language,
        }),
      ),
      usage: t(group.usage),
    })),
    faq: content.faq.map((entry: FaqEntry): ContentSnapshot['faq'][number] => ({
      id: entry.id,
      question: t(entry.question),
      answer: t(entry.answer),
    })),
    legal: {
      notice: publicLegal(content.legal.notice, locale),
      privacy: publicLegal(content.legal.privacy, locale),
    },
    maintenance: {
      enabled: content.maintenance.enabled,
      message: content.maintenance.messageIn(locale),
    },
  });
}
