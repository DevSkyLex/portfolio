import { InvalidValueError } from '@internal/content-domain/lib/errors/domain-error';
import {
  PROJECT_SEO_DESCRIPTION_MAX_LENGTH,
  PROJECT_SEO_TITLE_MAX_LENGTH,
} from '@internal/content-domain/lib/values/article-seo/article-seo';
import {
  LOCALES,
  type Locale,
} from '@internal/content-domain/lib/values/localized-text/localized-text';
import { assertTechKeys } from '@internal/content-domain/lib/values/tech-key/tech-key';
import { textPair, type TextPair } from '@internal/content-domain/lib/values/text-pair/text-pair';

/**
 * Constant SITE_SECTION_KEYS
 *
 * @description
 * Sections of the home page in their default order; mirrored by the content contracts.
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
 * Type SiteSectionKey
 * @type SiteSectionKey
 *
 * @description
 * Name of a section of the home page.
 */
export type SiteSectionKey = (typeof SITE_SECTION_KEYS)[number];

/**
 * Constant LINKED_SECTIONS
 *
 * @description
 * Sections that end with a link to a page of their own, the only ones whose link has a text.
 */
const LINKED_SECTIONS: ReadonlySet<SiteSectionKey> = new Set<SiteSectionKey>(['projects', 'faq']);

/**
 * Constant SITE_SETTINGS_LIMITS
 *
 * @description
 * Longest trimmed texts per language and largest number of hero technologies; mirrored by
 * `SITE_SETTINGS_LIMITS` in the content contracts (D10).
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
 * Every replaceable text of the public site with its longest trimmed length per language; mirrored by
 * `SITE_COPY_LIMITS` in the content contracts (D10).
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
  'seo.home.title': PROJECT_SEO_TITLE_MAX_LENGTH,
  'seo.home.description': PROJECT_SEO_DESCRIPTION_MAX_LENGTH,
  'seo.articles.title': PROJECT_SEO_TITLE_MAX_LENGTH,
  'seo.articles.description': PROJECT_SEO_DESCRIPTION_MAX_LENGTH,
  'seo.faq.title': PROJECT_SEO_TITLE_MAX_LENGTH,
  'seo.faq.description': PROJECT_SEO_DESCRIPTION_MAX_LENGTH,
  'seo.notice.title': PROJECT_SEO_TITLE_MAX_LENGTH,
  'seo.notice.description': PROJECT_SEO_DESCRIPTION_MAX_LENGTH,
  'seo.privacy.title': PROJECT_SEO_TITLE_MAX_LENGTH,
  'seo.privacy.description': PROJECT_SEO_DESCRIPTION_MAX_LENGTH,
} as const;

/**
 * Type SiteCopyKey
 * @type SiteCopyKey
 *
 * @description
 * Name of a replaceable text of the public site.
 */
export type SiteCopyKey = keyof typeof SITE_COPY_LIMITS;

/**
 * Type SiteCopy
 * @type SiteCopy
 *
 * @description
 * Texts written by the owner; a key left out keeps the text of the site.
 */
export type SiteCopy = Readonly<Partial<Record<SiteCopyKey, TextPair>>>;

/**
 * Interface SiteSection
 * @interface SiteSection
 *
 * @description
 * One section of the home page; a `null` text keeps the text of the site.
 */
export interface SiteSection {
  // #region Properties
  /**
   * Property key
   * @readonly
   *
   * @description
   * Section name.
   */
  readonly key: SiteSectionKey;

  /**
   * Property visible
   * @readonly
   *
   * @description
   * Whether the home page shows the section.
   */
  readonly visible: boolean;

  /**
   * Property title
   * @readonly
   *
   * @description
   * Heading of the section.
   */
  readonly title: TextPair | null;

  /**
   * Property menu
   * @readonly
   *
   * @description
   * Name of the section in the menu.
   */
  readonly menu: TextPair | null;

  /**
   * Property intro
   * @readonly
   *
   * @description
   * Sentence under the heading.
   */
  readonly intro: TextPair | null;

  /**
   * Property link
   * @readonly
   *
   * @description
   * Text of the link that ends the section, for `projects` and `faq` only.
   */
  readonly link: TextPair | null;
  // #endregion
}

/**
 * Interface SiteCv
 * @interface SiteCv
 *
 * @description
 * CV documents offered by the public site: one media identifier per language, or `null` without one.
 */
export interface SiteCv {
  // #region Properties
  /**
   * Property fr
   * @readonly
   *
   * @description
   * French document, also offered in English when there is no English one.
   */
  readonly fr: string | null;

  /**
   * Property en
   * @readonly
   *
   * @description
   * English document.
   */
  readonly en: string | null;
  // #endregion
}

/**
 * Interface SiteAvailability
 * @interface SiteAvailability
 *
 * @description
 * Availability shown on the public site, with its last day.
 */
export interface SiteAvailability {
  // #region Properties
  /**
   * Property text
   * @readonly
   *
   * @description
   * Text shown.
   */
  readonly text: TextPair;

  /**
   * Property until
   * @readonly
   *
   * @description
   * Last day it is shown, `YYYY-MM-DD` in Paris, or `null` without an end.
   */
  readonly until: string | null;
  // #endregion
}

/**
 * Interface SiteSettingsProps
 * @interface SiteSettingsProps
 *
 * @description
 * Complete state of the singleton settings of the public site.
 */
export interface SiteSettingsProps {
  // #region Properties
  /**
   * Property sections
   * @readonly
   *
   * @description
   * Every section once, in the order of the page.
   */
  readonly sections: readonly SiteSection[];

  /**
   * Property copy
   * @readonly
   *
   * @description
   * Texts that replace those of the site.
   */
  readonly copy: SiteCopy;

  /**
   * Property heroTechs
   * @readonly
   *
   * @description
   * Technology keys of the hero; empty for an automatic choice.
   */
  readonly heroTechs: readonly string[];

  /**
   * Property socialImage
   * @readonly
   *
   * @description
   * Media identifier of the image of the social cards, or `null`.
   */
  readonly socialImage: string | null;

  /**
   * Property cv
   * @readonly
   *
   * @description
   * Media identifiers of the CV documents by language.
   */
  readonly cv: SiteCv;

  /**
   * Property availability
   * @readonly
   *
   * @description
   * Availability, or `null` when the site shows none.
   */
  readonly availability: SiteAvailability | null;

  /**
   * Property version
   * @readonly
   *
   * @description
   * Optimistic-lock version, starting at 1 (the settings never written).
   */
  readonly version: number;
  // #endregion
}

/**
 * Type SiteSettingsRevision
 * @type SiteSettingsRevision
 *
 * @description
 * Administration-editable part of the settings; the version uses the repository's precondition.
 */
export type SiteSettingsRevision = Omit<SiteSettingsProps, 'version'>;

/**
 * Interface SiteSettingsDraft
 * @interface SiteSettingsDraft
 *
 * @description
 * Unvalidated settings, received from an administrator or read from storage: the section and text
 * keys are not checked yet.
 */
export interface SiteSettingsDraft extends Omit<SiteSettingsRevision, 'sections' | 'copy'> {
  // #region Properties
  /**
   * Property sections
   * @readonly
   *
   * @description
   * Sections under any key.
   */
  readonly sections: readonly (Omit<SiteSection, 'key'> & { readonly key: string })[];

  /**
   * Property copy
   * @readonly
   *
   * @description
   * Texts under any key.
   */
  readonly copy: Readonly<Record<string, TextPair | undefined>>;
  // #endregion
}

/**
 * Function isSiteCopyKey
 *
 * @description
 * Tells whether the site still has the text named by `key`.
 *
 * @param {string} key - Key to check.
 * @returns {boolean} Whether the key is known.
 */
function isSiteCopyKey(key: string): key is SiteCopyKey {
  return Object.hasOwn(SITE_COPY_LIMITS, key);
}

/**
 * Function isSiteSectionKey
 *
 * @description
 * Tells whether the home page still has the section named by `key`.
 *
 * @param {string} key - Key to check.
 * @returns {boolean} Whether the key is known.
 */
function isSiteSectionKey(key: string): key is SiteSectionKey {
  return (SITE_SECTION_KEYS as readonly string[]).includes(key);
}

/**
 * Function untouchedSection
 *
 * @description
 * Section shown with the texts of the site.
 *
 * @param {SiteSectionKey} key - Section name.
 * @returns {SiteSection} Default section.
 */
function untouchedSection(key: SiteSectionKey): SiteSection {
  return { key, visible: true, title: null, menu: null, intro: null, link: null };
}

/**
 * Class SiteSettings
 * @class SiteSettings
 *
 * @description
 * Singleton settings of the public site: order, visibility and texts of the sections, replaced texts,
 * technologies of the hero, image of the social cards and availability. They are published content.
 */
export class SiteSettings {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Wraps validated state; callers use `initial`, `rehydrate` or `revise`.
   *
   * @param {SiteSettingsProps} props - Settings state.
   */
  private constructor(private props: SiteSettingsProps) {}
  // #endregion

  // #region Methods
  /**
   * Method initial
   * @method initial
   *
   * @description
   * Settings never written: every section visible in the default order, nothing replaced, version 1.
   *
   * @returns {SiteSettings} Default settings.
   */
  public static initial(): SiteSettings {
    return new SiteSettings({
      sections: SITE_SECTION_KEYS.map(untouchedSection),
      copy: {},
      heroTechs: [],
      socialImage: null,
      cv: { fr: null, en: null },
      availability: null,
      version: 1,
    });
  }

  /**
   * Method revisionOf
   * @method revisionOf
   *
   * @description
   * Validates an administrator draft and trims its texts.
   *
   * @param {SiteSettingsDraft} draft - Unvalidated settings.
   * @throws {InvalidValueError} With the contract path of the first invalid field.
   * @returns {SiteSettingsRevision} Domain revision.
   */
  public static revisionOf(draft: SiteSettingsDraft): SiteSettingsRevision {
    assertTechKeys('heroTechs', draft.heroTechs, SITE_SETTINGS_LIMITS.heroTechs);
    if (draft.socialImage !== null && draft.socialImage.trim() === '') {
      throw new InvalidValueError('socialImage', 'a media identifier is expected');
    }
    for (const locale of LOCALES) {
      if (draft.cv[locale]?.trim() === '') {
        throw new InvalidValueError(`cv.${locale}`, 'a media identifier is expected');
      }
    }
    return {
      sections: SiteSettings.sectionsOf(draft.sections),
      copy: SiteSettings.copyOf(draft.copy),
      heroTechs: [...draft.heroTechs],
      socialImage: draft.socialImage,
      cv: { fr: draft.cv.fr, en: draft.cv.en },
      availability: SiteSettings.availabilityOf(draft.availability),
    };
  }

  /**
   * Method rehydrate
   * @method rehydrate
   *
   * @description
   * Rebuilds persisted state. A section or a text can enter or leave the code without a migration: an
   * unknown key is dropped, a section missing from storage takes its default place.
   *
   * @param {SiteSettingsDraft & { readonly version: number }} stored - Persisted state.
   * @throws {InvalidValueError} When what remains breaks a rule of the settings.
   * @returns {SiteSettings} Rehydrated settings.
   */
  public static rehydrate(stored: SiteSettingsDraft & { readonly version: number }): SiteSettings {
    if (!Number.isInteger(stored.version) || stored.version < 1) {
      throw new InvalidValueError('version', 'integer greater than or equal to 1 expected');
    }
    const revision: SiteSettingsRevision = SiteSettings.revisionOf({
      ...stored,
      sections: SiteSettings.completeSections(stored.sections),
      copy: Object.fromEntries(
        Object.entries(stored.copy).filter(([key]: [string, unknown]): boolean =>
          isSiteCopyKey(key),
        ),
      ),
    });
    return new SiteSettings({ ...revision, version: stored.version });
  }

  /**
   * Method version
   * @method version
   *
   * @description
   * Returns the optimistic-lock version.
   *
   * @returns {number} Version.
   */
  public get version(): number {
    return this.props.version;
  }

  /**
   * Method revise
   * @method revise
   *
   * @description
   * Replaces the settings, keeping the version (the repository increments it).
   *
   * @param {SiteSettingsRevision} revision - Validated revision.
   * @returns {void} Completes after replacing the state.
   */
  public revise(revision: SiteSettingsRevision): void {
    this.props = { ...revision, version: this.props.version };
  }

  /**
   * Method mediaIds
   * @method mediaIds
   *
   * @description
   * Media the settings reference, once each: the social image and the CV documents.
   *
   * @returns {string[]} Media identifiers.
   */
  public mediaIds(): string[] {
    const { socialImage, cv }: SiteSettingsProps = this.props;
    return [
      ...new Set(
        [socialImage, cv.fr, cv.en].filter((id: string | null): id is string => id !== null),
      ),
    ];
  }

  /**
   * Method cvIn
   * @method cvIn
   *
   * @description
   * CV document offered in a language, the French one being the fallback.
   *
   * @param {Locale} locale - Language of the site.
   * @returns {string | null} Media identifier, or `null` without a document.
   */
  public cvIn(locale: Locale): string | null {
    return this.props.cv[locale] ?? this.props.cv.fr;
  }

  /**
   * Method availabilityOn
   * @method availabilityOn
   *
   * @description
   * Availability shown on a day; its last day is included.
   *
   * @param {string} day - Day of the visit in Paris, `YYYY-MM-DD`.
   * @returns {TextPair | null} Text, or `null` without one or once its last day is past.
   */
  public availabilityOn(day: string): TextPair | null {
    const { availability }: SiteSettingsProps = this.props;
    return availability === null || (availability.until !== null && availability.until < day)
      ? null
      : availability.text;
  }

  /**
   * Method snapshot
   * @method snapshot
   *
   * @description
   * Returns the persisted properties for adapters and presenters.
   *
   * @returns {SiteSettingsProps} Current state.
   */
  public snapshot(): SiteSettingsProps {
    return this.props;
  }

  /**
   * Method sectionsOf
   * @method sectionsOf
   *
   * @description
   * Checks the sections of a draft: every one once, the contact last and visible (the page and its
   * menu lead to it), a link text only where the section has a link.
   *
   * @param {SiteSettingsDraft['sections']} drafts - Sections in the wanted order.
   * @throws {InvalidValueError} Naming `sections` or `sections.<index>.<field>`.
   * @returns {SiteSection[]} Valid sections.
   */
  private static sectionsOf(drafts: SiteSettingsDraft['sections']): SiteSection[] {
    const keys: Set<string> = new Set(
      drafts.map((draft: SiteSettingsDraft['sections'][number]): string => draft.key),
    );
    if (
      drafts.length !== SITE_SECTION_KEYS.length ||
      !SITE_SECTION_KEYS.every((key: SiteSectionKey): boolean => keys.has(key))
    ) {
      throw new InvalidValueError('sections', 'every section is expected exactly once');
    }
    return drafts.map(
      (draft: SiteSettingsDraft['sections'][number], index: number): SiteSection => {
        const path: string = `sections.${index}`;
        const key: SiteSectionKey = draft.key as SiteSectionKey;
        if ((key === 'contact') !== (index === drafts.length - 1)) {
          throw new InvalidValueError('sections', 'the contact section stays last');
        }
        if (key === 'contact' && !draft.visible) {
          throw new InvalidValueError(`${path}.visible`, 'the contact section stays visible');
        }
        if (draft.link !== null && !LINKED_SECTIONS.has(key)) {
          throw new InvalidValueError(`${path}.link`, `the "${key}" section has no link`);
        }
        const text = (field: 'title' | 'menu' | 'intro' | 'link'): TextPair | null => {
          const value: TextPair | null = draft[field];
          return value === null
            ? null
            : textPair(`${path}.${field}`, value, SITE_SETTINGS_LIMITS[field]);
        };
        return {
          key,
          visible: draft.visible,
          title: text('title'),
          menu: text('menu'),
          intro: text('intro'),
          link: text('link'),
        };
      },
    );
  }

  /**
   * Method completeSections
   * @method completeSections
   *
   * @description
   * Drops the stored sections the page no longer has and adds the ones it gained, each after the
   * nearest section that precedes it in the default order; the contact stays last.
   *
   * @param {SiteSettingsDraft['sections']} stored - Persisted sections.
   * @returns {SiteSettingsDraft['sections']} Every section of the page.
   */
  private static completeSections(
    stored: SiteSettingsDraft['sections'],
  ): SiteSettingsDraft['sections'] {
    const sections: SiteSettingsDraft['sections'][number][] = stored.filter(
      (section: SiteSettingsDraft['sections'][number]): boolean => isSiteSectionKey(section.key),
    );
    SITE_SECTION_KEYS.forEach((key: SiteSectionKey, rank: number): void => {
      if (sections.some((section): boolean => section.key === key)) return;
      const previous: number = sections.findIndex(
        (section): boolean => section.key === SITE_SECTION_KEYS[rank - 1],
      );
      sections.splice(key === 'contact' ? sections.length : previous + 1, 0, untouchedSection(key));
    });
    return sections;
  }

  /**
   * Method copyOf
   * @method copyOf
   *
   * @description
   * Checks the replaced texts of a draft.
   *
   * @param {SiteSettingsDraft['copy']} draft - Texts by key.
   * @throws {InvalidValueError} Naming `copy.<key>` for an unknown key, or the text of a known one.
   * @returns {SiteCopy} Trimmed texts.
   */
  private static copyOf(draft: SiteSettingsDraft['copy']): SiteCopy {
    const copy: Partial<Record<SiteCopyKey, TextPair>> = {};
    for (const [key, value] of Object.entries(draft)) {
      if (!isSiteCopyKey(key)) {
        throw new InvalidValueError(`copy.${key}`, 'the site has no such text');
      }
      if (value !== undefined) {
        copy[key] = textPair(`copy.${key}`, value, SITE_COPY_LIMITS[key]);
      }
    }
    return copy;
  }

  /**
   * Method availabilityOf
   * @method availabilityOf
   *
   * @description
   * Checks the availability of a draft: its text and a real calendar day.
   *
   * @param {SiteAvailability | null} draft - Availability, or `null`.
   * @throws {InvalidValueError} Naming `availability.text.<locale>` or `availability.until`.
   * @returns {SiteAvailability | null} Valid availability.
   */
  private static availabilityOf(draft: SiteAvailability | null): SiteAvailability | null {
    if (draft === null) return null;
    if (draft.until !== null) {
      const day: Date = new Date(`${draft.until}T00:00:00Z`);
      if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== draft.until) {
        throw new InvalidValueError('availability.until', 'a day as YYYY-MM-DD is expected');
      }
    }
    return {
      text: textPair('availability.text', draft.text, SITE_SETTINGS_LIMITS.availability),
      until: draft.until,
    };
  }
  // #endregion
}
