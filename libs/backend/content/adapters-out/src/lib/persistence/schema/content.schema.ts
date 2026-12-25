import type {
  ArticleDocumentProps,
  LegalDocumentKind,
  LocalizedTextProps,
  MaintenanceMessage,
  ProfileLinkKind,
  ProjectPeriodProps,
  PublicationKind,
  SiteAvailability,
  SiteCv,
  SiteSettingsDraft,
  ArticleSeoProps,
} from '@vfortin/content-domain';
import {
  type PgSchema,
  boolean,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import type { SeoSourceFailure } from '@vfortin/content-application';

/**
 * Constant contentSchema
 *
 * @description
 * PostgreSQL schema owned by the content bounded context and accessed only by its adapters.
 */
export const contentSchema: PgSchema<'content'> = pgSchema('content');

/**
 * Type Text
 * @type Text
 *
 * @description
 * Persisted localized text shape used by content JSON columns.
 */
type Text = LocalizedTextProps;

/**
 * Interface ArticleColumn
 * @interface ArticleColumn
 *
 * @description
 * JSON representation of a project article: one document per language, as the domain value stores it
 * (D40).
 */
export interface ArticleColumn {
  // #region Properties
  /**
   * Property fr
   * @readonly
   *
   * @description
   * French document.
   */
  readonly fr: ArticleDocumentProps;

  /**
   * Property en
   * @readonly
   *
   * @description
   * English document, absent until translated.
   */
  readonly en?: ArticleDocumentProps;
  // #endregion
}

/**
 * Interface CoverImageColumn
 * @interface CoverImageColumn
 *
 * @description
 * JSON representation of one picture of a cover; the purge query also reads its media reference.
 */
export interface CoverImageColumn {
  // #region Properties
  /**
   * Property media
   * @readonly
   *
   * @description
   * Identifier of the uploaded media.
   */
  readonly media: string;

  /**
   * Property alt
   * @readonly
   *
   * @description
   * Alternative text per language.
   */
  readonly alt: { readonly fr: string; readonly en?: string };
  // #endregion
}

/**
 * Interface CoverColumn
 * @interface CoverColumn
 *
 * @description
 * JSON representation of a project cover with its optional phone capture.
 */
export interface CoverColumn extends CoverImageColumn {
  // #region Properties
  /**
   * Property phone
   * @readonly
   *
   * @description
   * Phone capture; absent when there is none and in the rows written before it existed.
   */
  readonly phone?: CoverImageColumn;
  // #endregion
}

/**
 * Type SeoTextsColumn
 * @type SeoTextsColumn
 *
 * @description
 * JSON representation of the search title and description of a project (D42); the keywords have their
 * own column, so the rows written before them need no rewrite.
 */
export type SeoTextsColumn = Pick<ArticleSeoProps, 'title' | 'description'>;

/**
 * Type SeoKeywordsColumn
 * @type SeoKeywordsColumn
 *
 * @description
 * JSON representation of the search keywords of a project per language, empty lists left out.
 */
export type SeoKeywordsColumn = ArticleSeoProps['keywords'];

/**
 * Constant EMPTY_SEO
 *
 * @description
 * Stored search texts of a project without any, the column default for existing rows.
 */
const EMPTY_SEO: SeoTextsColumn = { title: {}, description: {} };

/**
 * Constant EMPTY_SEO_KEYWORDS
 *
 * @description
 * Stored keywords of a project without any, the column default for existing rows: the public page then
 * falls back on the project's technologies.
 */
const EMPTY_SEO_KEYWORDS: SeoKeywordsColumn = {};

/**
 * Constant projects
 *
 * @description
 * Drizzle table storing project identity, editable content and publication state.
 */
export const projects = contentSchema.table('projects', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: ['project', 'article'] })
    .$type<PublicationKind>()
    .notNull()
    .default('project'),
  taxonomy: jsonb('taxonomy').$type<{
    category: { key: string; label: LocalizedTextProps } | null;
    tags: { key: string; label: LocalizedTextProps }[];
  }>(),
  slug: text('slug').notNull().unique(),
  title: jsonb('title').$type<Text>().notNull(),
  summary: jsonb('summary').$type<Text>().notNull(),
  lead: jsonb('lead').$type<Text>().notNull(),
  // Start and end, months or whole years (D46); the snapshot's label is written from it.
  period: jsonb('period').$type<ProjectPeriodProps>().notNull(),
  client: jsonb('client').$type<Text>().notNull(),
  role: jsonb('role').$type<Text>().notNull(),
  place: jsonb('place').$type<Text>().notNull(),
  siteUrl: text('site_url'),
  techs: jsonb('techs').$type<string[]>().notNull(),
  featured: boolean('featured').notNull().default(false),
  position: integer('position').notNull(),
  status: text('status', { enum: ['draft', 'published'] }).notNull(),
  version: integer('version').notNull().default(1),
  article: jsonb('article').$type<ArticleColumn>().notNull(),
  cover: jsonb('cover').$type<CoverColumn>(),
  seo: jsonb('seo').$type<SeoTextsColumn>().notNull().default(EMPTY_SEO),
  seoKeywords: jsonb('seo_keywords')
    .$type<SeoKeywordsColumn>()
    .notNull()
    .default(EMPTY_SEO_KEYWORDS),
});

/**
 * Constant articleList
 *
 * @description
 * Singleton row `id = 1` holding the version of the list of publications (D62): creations, copies,
 * deletions and moves bump it, and a reorder quotes it in `If-Match`. Updating the row also serializes
 * those writes. A missing row reads as version 1, so the migration writes none.
 */
export const articleList = contentSchema.table('article_list', {
  id: integer('id').primaryKey(),
  version: integer('version').notNull().default(1),
});

/**
 * Constant media
 *
 * @description
 * Drizzle table of the uploaded images (D40). The id names the files `<id>.webp` and
 * `<id>-960.webp`; the unique SHA-256 of the uploaded bytes makes a repeated upload idempotent.
 */
export const media = contentSchema.table('media', {
  id: uuid('id').primaryKey(),
  // `image` or `video` (D57); rows uploaded before videos are images.
  kind: text('kind', { enum: ['image', 'video', 'document'] })
    .notNull()
    .default('image'),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  bytes: integer('bytes').notNull(),
  sha256: text('sha256').notNull().unique(),
  hasSmall: boolean('has_small').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  unlinkedAt: timestamp('unlinked_at', { withTimezone: true, mode: 'date' }),
});

/**
 * Constant timelineEntries
 *
 * @description
 * Drizzle table storing education and experience entries with month-precision dates, their order
 * within their kind (`position`, from 0), the media identifier of their logo and the optimistic-lock
 * version of their content.
 */
export const timelineEntries = contentSchema.table('timeline_entries', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: ['education', 'experience'] }).notNull(),
  title: jsonb('title').$type<Text>().notNull(),
  place: jsonb('place').$type<Text>().notNull(),
  description: jsonb('description').$type<Text>().notNull(),
  startYear: integer('start_year').notNull(),
  startMonth: integer('start_month').notNull(),
  endYear: integer('end_year'),
  endMonth: integer('end_month'),
  techs: jsonb('techs').$type<string[]>().notNull(),
  // Media shown for the company or the school; the purge reads this column as a reference (D40).
  logo: uuid('logo'),
  position: integer('position').notNull().default(0),
  version: integer('version').notNull().default(1),
});

/**
 * Constant timelineLists
 *
 * @description
 * One row per timeline kind holding the version of its list: creations, deletions and moves bump it,
 * and a reorder quotes it in `If-Match`. Updating the row also serializes those writes per kind.
 */
export const timelineLists = contentSchema.table('timeline_lists', {
  kind: text('kind', { enum: ['education', 'experience'] }).primaryKey(),
  version: integer('version').notNull().default(1),
});

/**
 * Constant faqEntries
 *
 * @description
 * Drizzle table storing the questions of the public FAQ and their plain-text answers, their editorial
 * order (`position`, from 0) and the optimistic-lock version of their content.
 */
export const faqEntries = contentSchema.table('faq_entries', {
  id: text('id').primaryKey(),
  question: jsonb('question').$type<Text>().notNull(),
  answer: jsonb('answer').$type<Text>().notNull(),
  position: integer('position').notNull().default(0),
  version: integer('version').notNull().default(1),
});

/**
 * Constant faqList
 *
 * @description
 * Singleton row `id = 1` holding the version of the FAQ list: creations, deletions and moves bump it,
 * and a reorder quotes it in `If-Match`. Updating the row also serializes those writes. A missing row
 * reads as version 1, so the migration writes none.
 */
export const faqList = contentSchema.table('faq_list', {
  id: integer('id').primaryKey(),
  version: integer('version').notNull().default(1),
});

/**
 * Constant maintenance
 *
 * @description
 * Singleton row `id = 1` holding the public site's maintenance switch, its message per locale and its
 * optimistic-lock version. It is outside the content revision and the publication batches: the public
 * snapshot reads it live. A missing row reads as disabled at version 1, so the migration writes none.
 */
export const maintenance = contentSchema.table('maintenance', {
  id: integer('id').primaryKey(),
  enabled: boolean('enabled').notNull().default(false),
  message: jsonb('message').$type<MaintenanceMessage>().notNull(),
  version: integer('version').notNull().default(1),
});

/**
 * Constant siteSettings
 *
 * @description
 * Singleton row `id = 1` holding the settings of the public site (D61) and their optimistic-lock
 * version: sections in the order of the page, replaced texts by key, technologies of the hero, image of
 * the social cards, CV documents and availability. It belongs to the content revision. A missing row reads as the
 * default settings at version 1, so the migration writes none.
 */
export const siteSettings = contentSchema.table('site_settings', {
  id: integer('id').primaryKey(),
  sections: jsonb('sections').$type<SiteSettingsDraft['sections']>().notNull(),
  copy: jsonb('copy').$type<SiteSettingsDraft['copy']>().notNull(),
  heroTechs: jsonb('hero_techs').$type<readonly string[]>().notNull(),
  // Media of the social cards; the purge reads this column as a reference (D40).
  socialImage: uuid('social_image'),
  // CV document per language (D62), read by the purge as a reference too.
  cv: jsonb('cv').$type<SiteCv>().notNull().default({ fr: null, en: null }),
  availability: jsonb('availability').$type<SiteAvailability>(),
  version: integer('version').notNull().default(1),
});

/**
 * Constant skillGroups
 *
 * @description
 * Drizzle table storing ordered skill domains and their technology keys.
 */
export const skillGroups = contentSchema.table('skill_groups', {
  id: text('id').primaryKey(),
  domain: jsonb('domain').$type<Text>().notNull(),
  techs: jsonb('techs').$type<{ key: string; language: string | null }[]>().notNull(),
  usage: jsonb('usage').$type<Text>().notNull(),
  position: integer('position').notNull(),
});

/**
 * Constant skillList
 *
 * @description
 * Singleton row `id = 1` holding the version of the skill groups, which are edited as one document:
 * replacing them quotes it in `If-Match` and bumps it. A missing row reads as version 1, so the
 * migration writes none.
 */
export const skillList = contentSchema.table('skill_list', {
  id: integer('id').primaryKey(),
  version: integer('version').notNull().default(1),
});

/**
 * Type ProfileLinksColumn
 * @type ProfileLinksColumn
 *
 * @description
 * JSON representation of the public links of the profile, in display order.
 */
export type ProfileLinksColumn = { kind: ProfileLinkKind; url: string; label: string | null }[];

/**
 * Constant profile
 *
 * @description
 * Singleton profile row, identified by id `1`, containing home and About section copy, the public
 * links (written by migration 0009 for an existing row) and the optimistic-lock version of the
 * « Informations » editor.
 */
export const profile = contentSchema.table('profile', {
  id: integer('id').primaryKey(),
  heroIntro: jsonb('hero_intro').$type<Text>().notNull(),
  aboutStatement: jsonb('about_statement').$type<Text>().notNull(),
  aboutLead: jsonb('about_lead').$type<Text>().notNull(),
  facts: jsonb('facts').$type<{ label: Text; value: Text }[]>().notNull(),
  links: jsonb('links').$type<ProfileLinksColumn>().notNull().default([]),
  version: integer('version').notNull().default(1),
});

/**
 * Interface LegalBodyColumn
 * @interface LegalBodyColumn
 *
 * @description
 * JSON representation of a legal document: one article document per language, without figures.
 */
export interface LegalBodyColumn {
  // #region Properties
  /**
   * Property fr
   * @readonly
   *
   * @description
   * French document.
   */
  readonly fr: ArticleDocumentProps;

  /**
   * Property en
   * @readonly
   *
   * @description
   * English document.
   */
  readonly en: ArticleDocumentProps;
  // #endregion
}

/**
 * Constant legalDocuments
 *
 * @description
 * The legal notice and the privacy policy, one row per kind (written by migration 0009 and the seed),
 * with the time of their last save and their optimistic-lock version.
 */
export const legalDocuments = contentSchema.table('legal_documents', {
  kind: text('kind', { enum: ['notice', 'privacy'] })
    .$type<LegalDocumentKind>()
    .primaryKey(),
  body: jsonb('body').$type<LegalBodyColumn>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  version: integer('version').notNull().default(1),
});

/**
 * Constant contentRevision
 *
 * @description
 * Singleton row with id `1` holding the revision of public content.
 */
export const contentRevision = contentSchema.table('content_revision', {
  id: integer('id').primaryKey(),
  revision: integer('revision').notNull(),
});

/**
 * Constant siteBuildRequests
 *
 * @description
 * Outbox table with one rebuild request per published revision; dispatching the newest revision
 * covers earlier requests.
 */
/** Persisted rows retained while editors prepare a grouped publication. */
export interface FrozenContentRows {
  readonly projects: (typeof projects.$inferSelect)[];
  readonly profile: (typeof profile.$inferSelect)[];
  /** `logo` is absent from a batch frozen before the logos existed. */
  readonly timeline: (Omit<typeof timelineEntries.$inferSelect, 'logo'> & {
    readonly logo?: string | null;
  })[];
  readonly skills: (typeof skillGroups.$inferSelect)[];
  /** Absent from a batch frozen before the FAQ existed: the snapshot then reads the live rows. */
  readonly faq?: (typeof faqEntries.$inferSelect)[];
  /** Absent from a batch frozen before the site settings existed; empty without a stored row. */
  readonly settings?: (typeof siteSettings.$inferSelect)[];
  readonly legal: (Omit<typeof legalDocuments.$inferSelect, 'updatedAt'> & { updatedAt: string })[];
  readonly media: (Omit<typeof media.$inferSelect, 'createdAt' | 'unlinkedAt'> & {
    createdAt: string;
    unlinkedAt: string | null;
  })[];
}

/** Explicit publication batch; its frozen rows survive service restarts. */
export const publicationState = contentSchema.table('publication_state', {
  id: integer('id').primaryKey(),
  version: integer('version').notNull().default(1),
  baseRevision: integer('base_revision').notNull().default(0),
  frozen: jsonb('frozen').$type<FrozenContentRows>(),
});

export const siteBuildRequests = contentSchema.table('site_build_requests', {
  revision: integer('revision').primaryKey(),
  status: text('status', { enum: ['pending', 'dispatched'] }).notNull(),
  attempts: integer('attempts').notNull().default(0),
  requestedAt: timestamp('requested_at', { withTimezone: true, mode: 'date' }).notNull(),
  nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true, mode: 'date' }).notNull(),
  claimedUntil: timestamp('claimed_until', { withTimezone: true, mode: 'date' }),
  dispatchedAt: timestamp('dispatched_at', { withTimezone: true, mode: 'date' }),
  lastError: text('last_error'),
});

/**
 * Constant seoReports
 *
 * @description
 * Cache of the Google reports of the SEO dashboard (D47), one row per source and range (`all` for the
 * Web Vitals): the last report fetched, kept when a later attempt fails, and the outcome of the last
 * attempt. The dashboard reads it; the daily job and the manual refresh write it.
 */
export const seoReports = contentSchema.table(
  'seo_reports',
  {
    source: text('source', { enum: ['search-console', 'analytics', 'web-vitals'] }).notNull(),
    range: text('range', { enum: ['7d', '28d', '90d', '365d', 'all'] }).notNull(),
    data: jsonb('data').$type<unknown>(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true, mode: 'date' }),
    failure: jsonb('failure').$type<SeoSourceFailure>(),
    attemptedAt: timestamp('attempted_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.source, table.range] })],
);

/**
 * Constant seoRefresh
 *
 * @description
 * Singleton row `id = 1` holding the start and end of the last dashboard refresh; claiming a refresh
 * updates its start conditionally, which serializes the manual refresh and the daily job.
 */
export const seoRefresh = contentSchema.table('seo_refresh', {
  id: integer('id').primaryKey(),
  startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }),
  finishedAt: timestamp('finished_at', { withTimezone: true, mode: 'date' }),
});

/**
 * Constant contentTables
 *
 * @description
 * Table registry passed to shared database helpers to infer the content database handle type.
 */
export const contentTables = {
  projects,
  timelineEntries,
  timelineLists,
  articleList,
  faqEntries,
  faqList,
  maintenance,
  siteSettings,
  skillGroups,
  skillList,
  profile,
  legalDocuments,
  contentRevision,
  publicationState,
  siteBuildRequests,
  media,
  seoReports,
  seoRefresh,
} as const;
