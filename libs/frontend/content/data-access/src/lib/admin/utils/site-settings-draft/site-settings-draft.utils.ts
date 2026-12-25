import type { SiteSettingsRequest } from '@vfortin/content-contracts';
import type { SiteCopyKey } from '@vfortin/content-web-model';
import { SITE_COPY_LIMITS } from '@internal/content-web-data-access/lib/admin/constants/site-settings.constants';
import type { AdminSiteSection } from '@internal/content-web-data-access/lib/admin/models/admin-site-section/admin-site-section.interface';
import type { AdminSiteSettings } from '@internal/content-web-data-access/lib/admin/models/admin-site-settings/admin-site-settings.interface';
import type { BilingualText } from '@internal/content-web-data-access/lib/admin/models/bilingual-text/bilingual-text.interface';
import type { SiteSectionDraft } from '@internal/content-web-data-access/lib/admin/models/site-section-draft/site-section-draft.interface';
import type { SiteSettingsDraft } from '@internal/content-web-data-access/lib/admin/models/site-settings-draft/site-settings-draft.interface';
import {
  emptyText,
  optionalText,
} from '@internal/content-web-data-access/lib/admin/utils/bilingual-text/bilingual-text.utils';

/**
 * Constant COPY_KEYS
 *
 * @description
 * Every replaceable text, in the order of the limits.
 *
 * @type {readonly SiteCopyKey[]}
 */
const COPY_KEYS: readonly SiteCopyKey[] = Object.keys(SITE_COPY_LIMITS) as SiteCopyKey[];

/**
 * Function toSiteSettingsDraft
 *
 * @description
 * Form values of the stored settings: every replaceable text is present, empty when not replaced.
 *
 * @param {AdminSiteSettings} settings - Stored settings.
 *
 * @returns {SiteSettingsDraft} Form values.
 */
export function toSiteSettingsDraft(settings: AdminSiteSettings): SiteSettingsDraft {
  const text = (value: Readonly<BilingualText> | null | undefined): BilingualText =>
    value ? { ...value } : emptyText();
  return {
    sections: settings.sections.map((section: AdminSiteSection): SiteSectionDraft => ({
      key: section.key,
      visible: section.visible,
      title: text(section.title),
      menu: text(section.menu),
      intro: text(section.intro),
      link: text(section.link),
    })),
    copy: Object.fromEntries(
      COPY_KEYS.map((key: SiteCopyKey): [SiteCopyKey, BilingualText] => [
        key,
        text(settings.copy[key]),
      ]),
    ) as SiteSettingsDraft['copy'],
    heroTechs: [...settings.heroTechs],
    socialImage: settings.socialImage ?? '',
    cv: { fr: settings.cv.fr ?? '', en: settings.cv.en ?? '' },
    availability: text(settings.availability?.text),
    availableUntil: settings.availability?.until ?? '',
  };
}

/**
 * Function toSiteSettingsRequest
 *
 * @description
 * Request body of a form, trimmed: a text blank in both languages gives the text of the site back
 * (`null`, or absent from `copy`), and a blank availability drops its last day too.
 *
 * @param {SiteSettingsDraft} draft - Form values.
 *
 * @returns {SiteSettingsRequest} Revision request.
 */
export function toSiteSettingsRequest(draft: SiteSettingsDraft): SiteSettingsRequest {
  const availability: BilingualText | null = optionalText(draft.availability);
  return {
    sections: draft.sections.map(
      (section: SiteSectionDraft): SiteSettingsRequest['sections'][number] => ({
        key: section.key,
        visible: section.visible,
        title: optionalText(section.title),
        menu: optionalText(section.menu),
        intro: optionalText(section.intro),
        link: optionalText(section.link),
      }),
    ),
    copy: Object.fromEntries(
      COPY_KEYS.flatMap((key: SiteCopyKey): [SiteCopyKey, BilingualText][] => {
        const text: BilingualText | null = optionalText(draft.copy[key]);
        return text === null ? [] : [[key, text]];
      }),
    ),
    heroTechs: draft.heroTechs.map((tech: string): string => tech.trim()).filter(Boolean),
    socialImage: draft.socialImage === '' ? null : draft.socialImage,
    cv: {
      fr: draft.cv.fr === '' ? null : draft.cv.fr,
      en: draft.cv.en === '' ? null : draft.cv.en,
    },
    availability:
      availability === null
        ? null
        : {
            text: availability,
            until: draft.availableUntil === '' ? null : draft.availableUntil,
          },
  };
}
