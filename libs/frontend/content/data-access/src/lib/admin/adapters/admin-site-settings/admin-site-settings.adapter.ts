import type { AdminSiteSettingsDto } from '@vfortin/content-contracts';
import { toAdminMedia } from '@internal/content-web-data-access/lib/admin/adapters/admin-media/admin-media.adapter';
import type { AdminSiteSection } from '@internal/content-web-data-access/lib/admin/models/admin-site-section/admin-site-section.interface';
import type { AdminSiteSettings } from '@internal/content-web-data-access/lib/admin/models/admin-site-settings/admin-site-settings.interface';

/**
 * Function toAdminSiteSettings
 *
 * @description
 * Maps the administration DTO to its view model.
 *
 * @param {AdminSiteSettingsDto} dto - Settings received from the API.
 *
 * @returns {AdminSiteSettings} View model.
 */
export function toAdminSiteSettings(dto: AdminSiteSettingsDto): AdminSiteSettings {
  // The services and the site deploy separately: a content service older than the CV answers without it.
  const cv: AdminSiteSettingsDto['cv'] | undefined = (dto as Partial<AdminSiteSettingsDto>).cv;
  return {
    sections: dto.sections.map((section): AdminSiteSection => ({ ...section })),
    copy: { ...dto.copy } as AdminSiteSettings['copy'],
    heroTechs: [...dto.heroTechs],
    socialImage: dto.socialImage,
    cv: { fr: cv?.fr ?? null, en: cv?.en ?? null },
    availability:
      dto.availability === null
        ? null
        : { text: { ...dto.availability.text }, until: dto.availability.until },
    media: dto.media.map(toAdminMedia),
    version: dto.version,
  };
}
