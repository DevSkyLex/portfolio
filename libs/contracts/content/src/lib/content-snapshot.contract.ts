import { z } from 'zod/mini';
import {
  PublicArticleDocumentSchema,
  PublicImageSchema,
} from '@internal/content-contracts/lib/article-document.contract';
import { ProfileLinkDtoSchema } from '@internal/content-contracts/lib/admin-profile.contract';
import {
  PUBLICATION_TAXONOMY_LIMITS,
  PublicationTaxonKeySchema,
} from '@internal/content-contracts/lib/admin-project.contract';
import { LegalDocumentsSchema } from '@internal/content-contracts/lib/legal-document.contract';
import { PublicProjectSeoSchema } from '@internal/content-contracts/lib/project-seo.contract';
import {
  SITE_SECTION_KEYS,
  SiteSectionKeySchema,
  siteCopyShape,
} from '@internal/content-contracts/lib/admin-site-settings.contract';

/**
 * Constant ContentLocaleSchema
 *
 * @description
 * Restricts public snapshot requests and payloads to the supported French and English locales.
 */
export const ContentLocaleSchema = z.enum(['fr', 'en']);

/**
 * Type ContentLocale
 * @type ContentLocale
 *
 * @description
 * Locale identifier accepted for public content snapshots.
 */
export type ContentLocale = z.infer<typeof ContentLocaleSchema>;

/**
 * Constant ContentSnapshotQuerySchema
 *
 * @description
 * Validates the locale query parameter required to retrieve a public snapshot.
 */
export const ContentSnapshotQuerySchema = z.object({ locale: ContentLocaleSchema });

/**
 * Type ContentSnapshotQuery
 * @type ContentSnapshotQuery
 *
 * @description
 * Parsed query for selecting the locale of a public snapshot.
 */
export type ContentSnapshotQuery = z.infer<typeof ContentSnapshotQuerySchema>;

/**
 * Constant Text
 *
 * @description
 * Requires non-empty text in the translated public snapshot.
 */
const Text = z.string().check(z.minLength(1));

/**
 * Constant TechKeySchema
 *
 * @description
 * Restricts technology identifiers to lowercase kebab-case keys used by the frontend.
 */
const TechKeySchema = z.string().check(z.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/));

/**
 * Constant YearMonthSchema
 *
 * @description
 * Validates a calendar year and a month numbered from 1 through 12.
 */
const YearMonthSchema = z.object({
  year: z.int(),
  month: z.int().check(z.minimum(1), z.maximum(12)),
});

const PublicTaxonSchema = z.object({
  key: PublicationTaxonKeySchema,
  label: Text.check(z.maxLength(PUBLICATION_TAXONOMY_LIMITS.label)),
});

const PublicTaxonomySchema = z.object({
  category: PublicTaxonSchema,
  tags: z.array(PublicTaxonSchema).check(z.maxLength(PUBLICATION_TAXONOMY_LIMITS.tags)),
});

/**
 * Constant PublicCoverImageSchema
 *
 * @description
 * Resolved picture of a project cover with its localized alternative text.
 */
const PublicCoverImageSchema = z.extend(PublicImageSchema, { alt: z.string() });

/**
 * Constant ProjectDtoSchema
 *
 * @description
 * Validates one published project after content has been translated into the requested locale.
 */
export const ProjectDtoSchema = z.object({
  slug: Text,
  title: Text,
  summary: Text,
  lead: Text,
  periodLabel: Text,
  client: Text,
  role: Text,
  place: Text,
  siteUrl: z.nullable(z.url()),
  techs: z.array(TechKeySchema),
  featured: z.boolean(),
  article: PublicArticleDocumentSchema,
  /** `phone`: capture shown in front of the cover, absent without one and in older snapshots. */
  cover: z.nullable(
    z.extend(PublicCoverImageSchema, { phone: z.optional(PublicCoverImageSchema) }),
  ),
  seo: PublicProjectSeoSchema,
  taxonomy: z.optional(PublicTaxonomySchema),
});

/**
 * Type ProjectDto
 * @type ProjectDto
 *
 * @description
 * Localized project representation included in a public content snapshot.
 */
export type ProjectDto = z.infer<typeof ProjectDtoSchema>;

/** Published articles use the same rich content and SEO contract as project case studies. */
export const ArticleDtoSchema = z.extend(ProjectDtoSchema, {
  taxonomy: PublicTaxonomySchema,
});
export type ArticleDto = z.infer<typeof ArticleDtoSchema>;

/**
 * Constant ArticlePreviewDtoSchema
 *
 * @description
 * Stored version of an article, draft or not, in the shape of the public one: only the category label
 * may be empty, for a draft that has no category yet.
 */
export const ArticlePreviewDtoSchema = z.extend(ArticleDtoSchema, {
  taxonomy: z.extend(PublicTaxonomySchema, {
    category: z.extend(PublicTaxonSchema, {
      label: z.string().check(z.maxLength(PUBLICATION_TAXONOMY_LIMITS.label)),
    }),
  }),
});

/**
 * Type ArticlePreviewDto
 * @type ArticlePreviewDto
 *
 * @description
 * Preview of an article in one language, assignable to `ArticleDto`.
 */
export type ArticlePreviewDto = z.infer<typeof ArticlePreviewDtoSchema>;

/**
 * Constant TimelineEntryDtoSchema
 *
 * @description
 * Validates an education or experience entry with start and optional end calendar months.
 */
export const TimelineEntryDtoSchema = z.object({
  id: Text,
  kind: z.enum(['education', 'experience']),
  title: Text,
  place: Text,
  description: Text,
  start: YearMonthSchema,
  end: z.nullable(YearMonthSchema),
  techs: z.array(TechKeySchema),
  /** Logo of the place, which `place` names: no text of its own. Absent without one. */
  logo: z.optional(PublicImageSchema),
});

/**
 * Type TimelineEntryDto
 * @type TimelineEntryDto
 *
 * @description
 * Localized timeline item included in the public snapshot.
 */
export type TimelineEntryDto = z.infer<typeof TimelineEntryDtoSchema>;

/**
 * Constant SkillGroupDtoSchema
 *
 * @description
 * Validates a skill domain with at least one technology and its optional language label.
 */
export const SkillGroupDtoSchema = z.object({
  id: Text,
  domain: Text,
  techs: z
    .array(z.object({ key: TechKeySchema, language: z.nullable(z.string()) }))
    .check(z.minLength(1)),
  usage: Text,
});

/**
 * Type SkillGroupDto
 * @type SkillGroupDto
 *
 * @description
 * Localized skill group included in a public content snapshot.
 */
export type SkillGroupDto = z.infer<typeof SkillGroupDtoSchema>;

/**
 * Constant FaqEntryDtoSchema
 *
 * @description
 * Validates one question of the public FAQ and its plain-text answer, in the snapshot locale.
 */
export const FaqEntryDtoSchema = z.object({
  id: Text,
  question: Text,
  answer: Text,
});

/**
 * Type FaqEntryDto
 * @type FaqEntryDto
 *
 * @description
 * Localized FAQ entry included in the public snapshot, in editorial order.
 */
export type FaqEntryDto = z.infer<typeof FaqEntryDtoSchema>;

/**
 * Constant MaintenanceDtoSchema
 *
 * @description
 * Validates the public maintenance state in the snapshot locale: whether every public page shows the
 * maintenance screen, and its message (English falling back on French; empty for the screen's default
 * line).
 */
export const MaintenanceDtoSchema = z.object({
  enabled: z.boolean(),
  message: z.string().check(z.maxLength(500)),
});

/**
 * Type MaintenanceDto
 * @type MaintenanceDto
 *
 * @description
 * Localized maintenance state included in the public snapshot.
 */
export type MaintenanceDto = z.infer<typeof MaintenanceDtoSchema>;

/**
 * Constant SiteSettingsDtoSchema
 *
 * @description
 * Validates the settings of the site in the snapshot locale: the sections of the home page in their
 * order, the texts that replace those of the site (`null` or absent keeps them; a key this version
 * does not know is ignored), the technologies of the hero (empty for an automatic choice), the image of
 * the social cards, the CV with its size in bytes (the French one when there is no English one, `null`
 * without any and in a snapshot older than it) and the availability, `null` once its last day is past.
 */
export const SiteSettingsDtoSchema = z.object({
  sections: z.array(
    z.object({
      key: SiteSectionKeySchema,
      visible: z.boolean(),
      title: z.nullable(Text),
      menu: z.nullable(Text),
      intro: z.nullable(Text),
      link: z.nullable(Text),
    }),
  ),
  copy: z.object(siteCopyShape(() => Text)),
  heroTechs: z.array(TechKeySchema),
  socialImage: z.nullable(PublicImageSchema),
  cv: z._default(
    z.nullable(
      z.object({
        url: z.string().check(z.regex(/^\/media\/[0-9a-f-]{36}\.pdf$/)),
        bytes: z.int().check(z.positive()),
      }),
    ),
    null,
  ),
  availability: z.nullable(Text),
});

/**
 * Type SiteSettingsDto
 * @type SiteSettingsDto
 *
 * @description
 * Localized site settings included in the public snapshot.
 */
export type SiteSettingsDto = z.infer<typeof SiteSettingsDtoSchema>;

/**
 * Constant ProfileDtoSchema
 *
 * @description
 * Validates the localized introductory profile, its label-value facts and its public links (contact
 * section, footer). The links default to none, so that a snapshot written before them still builds.
 */
export const ProfileDtoSchema = z.object({
  heroIntro: Text,
  aboutStatement: Text,
  aboutLead: Text,
  facts: z.array(z.object({ label: Text, value: Text })),
  links: z._default(z.array(ProfileLinkDtoSchema), []),
});

/**
 * Type ProfileDto
 * @type ProfileDto
 *
 * @description
 * Localized profile section included in the public content snapshot.
 */
export type ProfileDto = z.infer<typeof ProfileDtoSchema>;

/**
 * Constant ContentSnapshotSchema
 *
 * @description
 * Validates the complete localized public payload, including its non-negative revision and all content
 * sections. The legal documents are required: a site build from a service older than them fails at
 * prerender and keeps the previous release online rather than publishing empty legal pages. The FAQ
 * defaults to no entry, the maintenance state to disabled and the site settings to none, so that a
 * snapshot written before them still builds.
 */
export const ContentSnapshotSchema = z.object({
  locale: ContentLocaleSchema,
  revision: z.int().check(z.nonnegative()),
  profile: ProfileDtoSchema,
  projects: z.array(ProjectDtoSchema),
  articles: z.optional(z.array(ArticleDtoSchema)),
  timeline: z.array(TimelineEntryDtoSchema),
  skills: z.array(SkillGroupDtoSchema),
  faq: z._default(z.array(FaqEntryDtoSchema), []),
  legal: LegalDocumentsSchema,
  maintenance: z._default(MaintenanceDtoSchema, { enabled: false, message: '' }),
  site: z._default(SiteSettingsDtoSchema, {
    sections: SITE_SECTION_KEYS.map((key): SiteSettingsDto['sections'][number] => ({
      key,
      visible: true,
      title: null,
      menu: null,
      intro: null,
      link: null,
    })),
    copy: {},
    heroTechs: [],
    socialImage: null,
    cv: null,
    availability: null,
  }),
});

/**
 * Type ContentSnapshot
 * @type ContentSnapshot
 *
 * @description
 * Fully parsed public content payload consumed by the portfolio site.
 */
export type ContentSnapshot = z.infer<typeof ContentSnapshotSchema>;
