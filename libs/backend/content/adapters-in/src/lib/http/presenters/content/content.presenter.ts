import type { AdminArticleView, MediaRecord, PublishedContent } from '@vfortin/content-application';
import {
  type ContentLocale,
  type ArticleDto,
  type ArticlePreviewDto,
  ArticlePreviewDtoSchema,
  type ContentSnapshot,
  ContentSnapshotSchema,
  type PublicArticleBlockDto,
  type PublicArticleDocumentDto,
  type PublicImageDto,
  type PublicLegalDocumentDto,
} from '@vfortin/content-contracts';
import {
  PROJECTS_CATEGORY,
  codeText,
  type ArticleBlock,
  type ArticleCodeBlock,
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
import { toArchitectureBlock } from '@internal/content-adapters-in/lib/http/presenters/architecture-layout/architecture-layout.presenter';
import { toPublicCodeBlock } from '@internal/content-adapters-in/lib/http/presenters/code-tokens/code-tokens.presenter';
import {
  toPublicFigure,
  toPublicImage,
} from '@internal/content-adapters-in/lib/http/presenters/media/media.presenter';
import { projectPeriodLabel } from '@internal/content-adapters-in/lib/http/presenters/project-period/project-period.presenter';
import { toSiteSettingsDto } from '@internal/content-adapters-in/lib/http/presenters/site-settings/site-settings.presenter';

/**
 * Function publicCode
 *
 * @description
 * Draws an architecture diagram and highlights any other code block; a diagram that cannot be drawn
 * stays the code it is written in.
 *
 * @param {ArticleCodeBlock} block - Code block.
 * @returns {Promise<PublicArticleBlockDto>} Public block.
 */
async function publicCode(block: ArticleCodeBlock): Promise<PublicArticleBlockDto> {
  const drawing: PublicArticleBlockDto | null =
    block.attrs.language === 'architecture' ? await toArchitectureBlock(codeText(block)) : null;
  return drawing ?? toPublicCodeBlock(block);
}

/**
 * Function publicArticle
 *
 * @description
 * Resolves the figures of a document to their public images and publishes its code blocks. A figure
 * whose media is not stored (which the revision check prevents) is left out rather than published
 * broken; a document left without blocks keeps one empty paragraph, as the editor does.
 *
 * @param {ArticleDocument} document - Document of the snapshot locale.
 * @param {ReadonlyMap<string, MediaRecord>} media - Stored media by identifier.
 * @param {Function} code - Publishes a code block.
 * @returns {Promise<PublicArticleDocumentDto>} Public document.
 */
async function publicArticle(
  document: ArticleDocument,
  media: ReadonlyMap<string, MediaRecord>,
  code: (block: ArticleCodeBlock) => PublicArticleBlockDto | Promise<PublicArticleBlockDto>,
): Promise<PublicArticleDocumentDto> {
  const blocks: readonly PublicArticleBlockDto[][] = await Promise.all(
    document
      .toProps()
      .content.map(async (block: ArticleBlock): Promise<PublicArticleBlockDto[]> => {
        if (block.type === 'codeBlock') {
          return [await code(block)];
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
      }),
  );
  const content: PublicArticleBlockDto[] = blocks.flat();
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
 * Projects a legal document into the snapshot locale; it has no figure, so no media is resolved, and
 * its page draws no diagram, so an architecture block keeps its source as code.
 *
 * @param {LegalDocument} document - Legal document.
 * @param {ContentLocale} locale - Snapshot locale.
 * @returns {Promise<PublicLegalDocumentDto>} Public document.
 */
async function publicLegal(
  document: LegalDocument,
  locale: ContentLocale,
): Promise<PublicLegalDocumentDto> {
  return {
    updatedOn: PARIS_DAY.format(document.updatedAt),
    document: await publicArticle(document.body[locale], new Map(), toPublicCodeBlock),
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
    : { ...toPublicImage(record), alt: image.alt[locale] || image.alt.fr };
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
 * Function publicLogo
 *
 * @description
 * Resolves the logo of a timeline entry; the key is left out without one or without its media.
 *
 * @param {TimelineEntry} entry - Timeline entry.
 * @param {ReadonlyMap<string, MediaRecord>} media - Stored media by identifier.
 * @returns {Pick<ContentSnapshot['timeline'][number], 'logo'>} Entry properties holding the logo.
 */
function publicLogo(
  entry: TimelineEntry,
  media: ReadonlyMap<string, MediaRecord>,
): Pick<ContentSnapshot['timeline'][number], 'logo'> {
  const record: MediaRecord | undefined = entry.logo === null ? undefined : media.get(entry.logo);
  return record === undefined ? {} : { logo: toPublicImage(record) };
}

/**
 * Function publicPublication
 *
 * @description
 * Projects a publication into a locale, French being the fallback of a missing English text or document.
 *
 * @param {Article} article - Publication.
 * @param {PublicationTaxon | null} category - Its category, `null` for a draft without one, whose label
 * is then empty.
 * @param {ReadonlyMap<string, MediaRecord>} media - Stored media by identifier.
 * @param {ContentLocale} locale - Requested locale.
 * @returns {Promise<ArticleDto>} Public publication.
 */
async function publicPublication(
  article: Article,
  category: PublicationTaxon | null,
  media: ReadonlyMap<string, MediaRecord>,
  locale: ContentLocale,
): Promise<ArticleDto> {
  const t: (text: LocalizedText) => string = (text: LocalizedText): string => text.in(locale);
  const p: ArticleProps = article.snapshot();
  const seo: LocalizedArticleSeo = p.seo.in(locale);
  const document: ArticleDocument | undefined = p.article[locale];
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
    // A draft may hold an empty English document: it counts as missing, as before a publication.
    article: await publicArticle(
      document === undefined || document.isEmpty() ? p.article.fr : document,
      media,
      publicCode,
    ),
    cover: publicCover(p.cover, media, locale),
    // Custom search values of this locale only; the page falls back on its own title, summary
    // and technologies.
    seo: { ...seo, keywords: [...seo.keywords] },
    taxonomy: {
      category:
        category === null
          ? { key: 'uncategorized', label: '' }
          : { key: category.key, label: t(category.label) },
      tags: article.taxonomy.tags.map((tag) => ({ key: tag.key, label: t(tag.label) })),
    },
  };
}

/**
 * Function categoryOf
 *
 * @description
 * Category a publication is shown under: its own, or the projects one for a project without any.
 *
 * @param {Article} article - Publication.
 * @returns {PublicationTaxon | null} Category, or `null` for an article without one.
 */
function categoryOf(article: Article): PublicationTaxon | null {
  return article.taxonomy.category ?? (article.kind === 'project' ? PROJECTS_CATEGORY : null);
}

/**
 * Function toArticlePreview
 *
 * @description
 * Presents the stored version of a publication, draft or not, exactly as the snapshot would.
 *
 * @param {AdminArticleView} view - Publication and its media.
 * @param {ContentLocale} locale - Requested locale.
 * @returns {Promise<ArticlePreviewDto>} Contract-validated preview.
 */
export async function toArticlePreview(
  { article, media }: AdminArticleView,
  locale: ContentLocale,
): Promise<ArticlePreviewDto> {
  return ArticlePreviewDtoSchema.parse(
    await publicPublication(
      article,
      categoryOf(article),
      new Map(media.map((record: MediaRecord): [string, MediaRecord] => [record.id, record])),
      locale,
    ),
  );
}

/**
 * Function toContentSnapshot
 *
 * @description
 * Projects the published domain content into the requested API locale, with figures, covers and logos
 * resolved to their public images and architecture diagrams laid out, then validates the result against the shared snapshot contract
 * before it leaves the HTTP adapter.
 *
 * @param {PublishedContent} content - Consistent published content snapshot.
 * @param {ContentLocale} locale - Locale selected by the site build.
 * @param {Date} now - Instant the snapshot is served, which ends an availability past its last day.
 * @returns {Promise<ContentSnapshot>} Contract-validated public content DTO.
 */
export async function toContentSnapshot(
  content: PublishedContent,
  locale: ContentLocale,
  now: Date = new Date(),
): Promise<ContentSnapshot> {
  const t: (text: LocalizedText) => string = (text: LocalizedText): string => text.in(locale);

  const publications: ArticleDto[] = await Promise.all(
    content.articles.map((article: Article): Promise<ArticleDto> => {
      const category: PublicationTaxon | null = categoryOf(article);
      if (category === null) throw new Error('Published article is missing its category.');
      return publicPublication(article, category, content.media, locale);
    }),
  );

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
      ...publicLogo(entry, content.media),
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
      notice: await publicLegal(content.legal.notice, locale),
      privacy: await publicLegal(content.legal.privacy, locale),
    },
    maintenance: {
      enabled: content.maintenance.enabled,
      message: content.maintenance.messageIn(locale),
    },
    site: toSiteSettingsDto(content.settings, content.media, locale, PARIS_DAY.format(now)),
  });
}
