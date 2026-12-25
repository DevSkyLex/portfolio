import type { AdminSiteSettingsView } from '@vfortin/content-application';
import type { AdminSiteSettingsDto, SiteSettingsRequest } from '@vfortin/content-contracts';
import type { SiteSection, SiteSettingsDraft, SiteSettingsProps } from '@vfortin/content-domain';
import { toMediaDto } from '@internal/content-adapters-in/lib/http/presenters/media/media.presenter';

/**
 * Function toSiteSettingsDraft
 *
 * @description
 * Maps a validated request to the domain draft; the field names are the same, so the domain reports
 * its errors under the contract paths (`sections.0.title.fr`, `copy.hero.hello.en`).
 *
 * @param {SiteSettingsRequest} body - Contract-validated settings.
 * @returns {SiteSettingsDraft} Domain draft.
 */
export function toSiteSettingsDraft(body: SiteSettingsRequest): SiteSettingsDraft {
  return {
    sections: body.sections,
    copy: body.copy,
    heroTechs: body.heroTechs,
    socialImage: body.socialImage,
    cv: body.cv,
    availability: body.availability,
  };
}

/**
 * Function toAdminSiteSettingsDto
 *
 * @description
 * Presents the settings to the administration with the stored media they reference.
 *
 * @param {AdminSiteSettingsView} view - Settings and their media.
 * @returns {AdminSiteSettingsDto} Administration settings.
 */
export function toAdminSiteSettingsDto(view: AdminSiteSettingsView): AdminSiteSettingsDto {
  const { sections, copy, heroTechs, socialImage, cv, availability, version }: SiteSettingsProps =
    view.settings.snapshot();
  return {
    sections: sections.map((section: SiteSection): AdminSiteSettingsDto['sections'][number] => ({
      ...section,
    })),
    copy: { ...copy },
    heroTechs: [...heroTechs],
    socialImage,
    cv: { ...cv },
    availability,
    media: view.media.map(toMediaDto),
    version,
  };
}
