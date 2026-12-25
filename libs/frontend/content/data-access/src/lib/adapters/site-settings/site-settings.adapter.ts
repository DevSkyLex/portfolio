import type { SiteSettingsDto } from '@vfortin/content-contracts';
import type { SiteSection, SiteSettings } from '@vfortin/content-web-model';
import { DEFAULT_SITE_SETTINGS } from '@internal/content-web-data-access/lib/constants/default-site-settings.constants';

/**
 * Function toSiteSettings
 *
 * @description
 * Projects the settings of a snapshot into their view model. A raw snapshot written before them reads
 * as an unchanged site, as the validation defaults it (D10). The social image has no alternative text.
 *
 * @param {SiteSettingsDto | undefined} dto - Settings of the snapshot, if it carries any.
 *
 * @returns {SiteSettings} Settings of the site.
 */
export function toSiteSettings(dto: SiteSettingsDto | undefined): SiteSettings {
  if (dto === undefined) return DEFAULT_SITE_SETTINGS;
  // Defaulted by the validation; a raw snapshot written before the CV (D62) has none.
  const cv: SiteSettingsDto['cv'] = (dto as Partial<SiteSettingsDto>).cv ?? null;
  return {
    sections: dto.sections.map((section): SiteSection => ({ ...section })),
    copy: { ...dto.copy } as SiteSettings['copy'],
    heroTechs: [...dto.heroTechs],
    socialImage: dto.socialImage === null ? null : { ...dto.socialImage, alt: '' },
    cv: cv === null ? null : { ...cv },
    availability: dto.availability,
  };
}
