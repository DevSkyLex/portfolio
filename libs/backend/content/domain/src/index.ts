export { DomainError, InvalidValueError } from '@internal/content-domain/lib/errors/domain-error';
export {
  LOCALES,
  SOURCE_LOCALE,
  LocalizedText,
  type Locale,
  type LocalizedTextProps,
} from '@internal/content-domain/lib/values/localized-text/localized-text';
export {
  ArticleDocument,
  CODE_LANGUAGES,
  codeText,
  type ArticleBlock,
  type ArticleCodeBlock,
  type ArticleDeepList,
  type ArticleDocumentProps,
  type ArticleFigureAttrs,
  type ArticleInline,
  type ArticleList,
  type ArticleMark,
  type ArticleNestedList,
  type ArticleParagraph,
  type CodeLanguage,
} from '@internal/content-domain/lib/values/article-document/article-document';
export {
  ARCHITECTURE_ERROR_CODES,
  ARCHITECTURE_LIMITS,
  parseArchitecture,
  type ArchitectureDiagram,
  type ArchitectureDirection,
  type ArchitectureError,
  type ArchitectureErrorCode,
  type ArchitectureGroup,
  type ArchitectureLink,
  type ArchitectureLinkEnds,
  type ArchitectureLinkStyle,
  type ArchitectureNode,
  type ArchitectureParse,
  type ArchitectureShape,
} from '@internal/content-domain/lib/values/architecture-diagram/architecture-diagram';
export {
  PROJECT_SEO_DESCRIPTION_MAX_LENGTH,
  PROJECT_SEO_KEYWORDS_MAX_COUNT,
  PROJECT_SEO_KEYWORD_MAX_LENGTH,
  PROJECT_SEO_KEYWORD_MIN_LENGTH,
  PROJECT_SEO_TITLE_MAX_LENGTH,
  ArticleSeo,
  type LocalizedArticleSeo,
  type OptionalLocalizedKeywordsProps,
  type OptionalLocalizedTextProps,
  type ArticleSeoProps,
} from '@internal/content-domain/lib/values/article-seo/article-seo';
export { Slug } from '@internal/content-domain/lib/values/slug/slug';
export { Period, type YearMonth } from '@internal/content-domain/lib/values/period/period';
export {
  ProjectPeriod,
  type ProjectPeriodBound,
  type ProjectPeriodProps,
} from '@internal/content-domain/lib/values/project-period/project-period';
export {
  ARTICLE_TITLE_LIMIT,
  Article,
  type LocalizedArticleBody,
  type ArticleCover,
  type ArticleCoverImage,
  type ArticleProps,
  type ArticleRevision,
  type ArticleStatus,
  type PublicationKind,
  type PublicationTaxon,
  type PublicationTaxonomy,
  PROJECTS_CATEGORY,
  PUBLICATION_TAXONOMY_LIMITS,
} from '@internal/content-domain/lib/article/article';
export {
  assertSkillGroup,
  type Profile,
  type ProfileFact,
  type SkillGroup,
  type SkillTech,
} from '@internal/content-domain/lib/profile/profile';
export {
  TIMELINE_ENTRY_LIMITS,
  TIMELINE_KINDS,
  TimelineEntry,
  type TimelineEntryDraft,
  type TimelineEntryProps,
  type TimelineEntryRevision,
  type TimelineKind,
} from '@internal/content-domain/lib/timeline/timeline-entry';
export {
  FAQ_ENTRY_LIMITS,
  FaqEntry,
  type FaqEntryDraft,
  type FaqEntryProps,
  type FaqEntryRevision,
} from '@internal/content-domain/lib/faq/faq-entry';
export {
  MAINTENANCE_LIMITS,
  MaintenanceMode,
  type MaintenanceMessage,
  type MaintenanceModeDraft,
  type MaintenanceModeProps,
  type MaintenanceRevision,
} from '@internal/content-domain/lib/maintenance/maintenance-mode';
export { type TextPair } from '@internal/content-domain/lib/values/text-pair/text-pair';
export {
  SITE_COPY_LIMITS,
  SITE_SECTION_KEYS,
  SITE_SETTINGS_LIMITS,
  SiteSettings,
  type SiteAvailability,
  type SiteCopy,
  type SiteCopyKey,
  type SiteCv,
  type SiteSection,
  type SiteSectionKey,
  type SiteSettingsDraft,
  type SiteSettingsProps,
  type SiteSettingsRevision,
} from '@internal/content-domain/lib/site-settings/site-settings';
export {
  SKILL_GROUP_LIMITS,
  reviseSkillGroups,
  type SkillGroupDraft,
} from '@internal/content-domain/lib/skills/skill-groups';
export {
  PROFILE_LIMITS,
  profileLinks,
  reviseProfile,
  type ProfileDraft,
} from '@internal/content-domain/lib/profile/profile';
export {
  PROFILE_LINK_KINDS,
  PROFILE_LINK_LIMITS,
  ProfileLink,
  type ProfileLinkKind,
  type ProfileLinkProps,
} from '@internal/content-domain/lib/values/profile-link/profile-link';
export {
  LEGAL_DOCUMENT_KINDS,
  LegalDocument,
  type LegalBody,
  type LegalDocumentKind,
  type LegalDocumentProps,
} from '@internal/content-domain/lib/legal/legal-document';
export {
  SEO_RANGES,
  SEO_RANGE_DAYS,
  isSeoRange,
  reportWindow,
  spanDays,
  type DateSpan,
  type ReportWindow,
  type SeoRange,
} from '@internal/content-domain/lib/values/seo-range/seo-range';
export {
  SEO_DESCRIPTION_MIN_LENGTH,
  SEO_FALLBACK_DESCRIPTION_LENGTH,
  SEO_SITE_NAME,
  SEO_TITLE_MIN_LENGTH,
  auditArticleSeo,
  fallbackDescription,
  type ArticleSeoAudit,
  type SeoAuditCode,
  type SeoAuditIssue,
  type SeoAuditSeverity,
  type SeoKeywordsSource,
  type SeoPageAudit,
} from '@internal/content-domain/lib/seo-audit/seo-audit';
