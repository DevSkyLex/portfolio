import { z } from 'zod/mini';
import { MediaDtoSchema } from '@internal/content-contracts/lib/media.contract';
import { PROJECT_SEO_LIMITS } from '@internal/content-contracts/lib/project-seo.contract';
import { textPairSchema } from '@internal/content-contracts/lib/text-pair.contract';

/**
 * Constant SITE_SECTION_KEYS
 *
 * @description
 * Sections of the home page in their default order; mirrored by the domain's `SITE_SECTION_KEYS`.
 */
export const SITE_SECTION_KEYS = [
  'projects',
  'skills',
  'about',
  'journey',
  'faq',
  'contact',
] as const;

/**
 * Constant SITE_SETTINGS_LIMITS
 *
 * @description
 * Longest trimmed texts of a section and of the availability, per language, and largest number of
 * technologies on the keys of the hero; mirrored by the domain's `SITE_SETTINGS_LIMITS` (D10).
 */
export const SITE_SETTINGS_LIMITS = {
  title: 48,
  menu: 20,
  intro: 200,
  link: 32,
  availability: 60,
  heroTechs: 16,
} as const;

/**
 * Constant SITE_COPY_LIMITS
 *
 * @description
 * Every text of the public site that the owner can replace, with its longest trimmed length per
 * language; mirrored by the domain's `SITE_COPY_LIMITS` (D10).
 */
export const SITE_COPY_LIMITS = {
  'hero.titleFirst': 24,
  'hero.titleSecond': 24,
  'hero.hello': 80,
  'hero.subtitle': 220,
  'hero.projects': 24,
  'hero.contact': 24,
  'timeline.today': 24,
  'contact.send': 32,
  'contact.sentTitle': 60,
  'contact.subjectJob': 40,
  'contact.subjectProject': 40,
  'contact.subjectOther': 40,
  'articles.title': 32,
  'notFound.title': 48,
  'notFound.text': 160,
  'maintenance.title': 48,
  'seo.home.title': PROJECT_SEO_LIMITS.title,
  'seo.home.description': PROJECT_SEO_LIMITS.description,
  'seo.articles.title': PROJECT_SEO_LIMITS.title,
  'seo.articles.description': PROJECT_SEO_LIMITS.description,
  'seo.faq.title': PROJECT_SEO_LIMITS.title,
  'seo.faq.description': PROJECT_SEO_LIMITS.description,
  'seo.notice.title': PROJECT_SEO_LIMITS.title,
  'seo.notice.description': PROJECT_SEO_LIMITS.description,
  'seo.privacy.title': PROJECT_SEO_LIMITS.title,
  'seo.privacy.description': PROJECT_SEO_LIMITS.description,
} as const;

/**
 * Type SiteCopyKeyDto
 * @type SiteCopyKeyDto
 *
 * @description
 * Name of a replaceable text of the public site.
 */
export type SiteCopyKeyDto = keyof typeof SITE_COPY_LIMITS;

/**
 * Constant SiteSectionKeySchema
 *
 * @description
 * Name of a section of the home page.
 */
export const SiteSectionKeySchema = z.enum(SITE_SECTION_KEYS);

/**
 * Type SiteSectionKeyDto
 * @type SiteSectionKeyDto
 *
 * @description
 * Name of a section of the home page.
 */
export type SiteSectionKeyDto = z.infer<typeof SiteSectionKeySchema>;

/**
 * Function siteCopyShape
 *
 * @description
 * Object shape with one optional schema per replaceable text.
 *
 * @param {(max: number) => T} schema - Schema of a text from its longest length.
 * @returns {Record<SiteCopyKeyDto, z.ZodMiniOptional<T>>} Shape of every key.
 */
export function siteCopyShape<T extends z.core.SomeType>(
  schema: (max: number) => T,
): Record<SiteCopyKeyDto, z.ZodMiniOptional<T>> {
  return Object.fromEntries(
    Object.entries(SITE_COPY_LIMITS).map(
      ([key, max]: [string, number]): [string, z.ZodMiniOptional<T>] => [
        key,
        z.optional(schema(max)),
      ],
    ),
  ) as Record<SiteCopyKeyDto, z.ZodMiniOptional<T>>;
}

/**
 * Constant SiteSectionSchema
 *
 * @description
 * One section of the home page; a `null` text leaves the text of the site.
 */
const SiteSectionSchema = z.object({
  key: SiteSectionKeySchema,
  visible: z.boolean(),
  title: z.nullable(textPairSchema(SITE_SETTINGS_LIMITS.title)),
  menu: z.nullable(textPairSchema(SITE_SETTINGS_LIMITS.menu)),
  intro: z.nullable(textPairSchema(SITE_SETTINGS_LIMITS.intro)),
  link: z.nullable(textPairSchema(SITE_SETTINGS_LIMITS.link)),
});

/**
 * Constant SiteSettingsRequestSchema
 *
 * @description
 * Body of a revision, which replaces the whole setting. The order of `sections` is the order of the
 * page; the service refuses (422) a contact section that is hidden or not last and a `link` on a
 * section that has none. An unknown key of `copy` is refused. `cv` names one uploaded PDF per language
 * (D62); it is required, so that a client that ignores it cannot remove the documents by omission.
 */
export const SiteSettingsRequestSchema = z.object({
  sections: z.array(SiteSectionSchema).check(
    z.length(SITE_SECTION_KEYS.length),
    z.refine(
      (sections: readonly { readonly key: string }[]): boolean =>
        new Set(sections.map((section): string => section.key)).size === sections.length,
      { message: 'Each section may appear only once.' },
    ),
  ),
  copy: z.strictObject(siteCopyShape(textPairSchema)),
  heroTechs: z.array(z.string().check(z.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/))).check(
    z.maxLength(SITE_SETTINGS_LIMITS.heroTechs),
    z.refine((techs: readonly string[]): boolean => new Set(techs).size === techs.length, {
      message: 'Each technology may appear only once.',
    }),
  ),
  socialImage: z.nullable(z.uuid()),
  cv: z.object({ fr: z.nullable(z.uuid()), en: z.nullable(z.uuid()) }),
  availability: z.nullable(
    z.object({
      text: textPairSchema(SITE_SETTINGS_LIMITS.availability),
      until: z.nullable(z.iso.date()),
    }),
  ),
});

/**
 * Type SiteSettingsRequest
 * @type SiteSettingsRequest
 *
 * @description
 * Validated revision of the site settings.
 */
export type SiteSettingsRequest = z.infer<typeof SiteSettingsRequestSchema>;

/**
 * Constant AdminSiteSettingsDtoSchema
 *
 * @description
 * Setting as the administration reads it, with its version (also its `ETag`) and the stored media of
 * `socialImage` and `cv`, to preview them.
 */
export const AdminSiteSettingsDtoSchema = z.extend(SiteSettingsRequestSchema, {
  media: z.array(MediaDtoSchema),
  version: z.int().check(z.minimum(1)),
});

/**
 * Type AdminSiteSettingsDto
 * @type AdminSiteSettingsDto
 *
 * @description
 * Administration site settings.
 */
export type AdminSiteSettingsDto = z.infer<typeof AdminSiteSettingsDtoSchema>;

/**
 * Constant SITE_SETTINGS_ERROR_CODES
 *
 * @description
 * Problem codes of the site settings besides `request.invalid` (400) and
 * `request.precondition-required` (428): a stale version (412), a value that breaks a rule of the
 * page, a media that is not stored, a social image that is not an image and a CV that is not a
 * document (422).
 */
export const SITE_SETTINGS_ERROR_CODES = {
  versionMismatch: 'content.version-mismatch',
  invalidValue: 'content.invalid-value',
  mediaNotFound: 'content.media-not-found',
  notImage: 'content.cover-not-image',
  notDocument: 'content.cv-not-document',
} as const;
