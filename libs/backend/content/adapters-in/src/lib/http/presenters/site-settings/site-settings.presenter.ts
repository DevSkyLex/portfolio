import type { MediaRecord } from '@vfortin/content-application';
import type { ContentLocale, SiteCopyKeyDto, SiteSettingsDto } from '@vfortin/content-contracts';
import type {
  SiteSection,
  SiteSettings,
  SiteSettingsProps,
  TextPair,
} from '@vfortin/content-domain';
import {
  fileSrc,
  toPublicImage,
} from '@internal/content-adapters-in/lib/http/presenters/media/media.presenter';

/**
 * Function toSiteSettingsDto
 *
 * @description
 * Projects the site settings into the snapshot locale: what the owner did not write stays `null` or
 * absent and keeps the text of the site, also in English. The CV is the only fallback on French. A
 * social image or a CV without its media is left out.
 *
 * @param {SiteSettings} settings - Published settings.
 * @param {ReadonlyMap<string, MediaRecord>} media - Stored media by identifier.
 * @param {ContentLocale} locale - Snapshot locale.
 * @param {string} day - Day in Paris the snapshot is served, `YYYY-MM-DD`, which ends the availability.
 * @returns {SiteSettingsDto} Public settings.
 */
export function toSiteSettingsDto(
  settings: SiteSettings,
  media: ReadonlyMap<string, MediaRecord>,
  locale: ContentLocale,
  day: string,
): SiteSettingsDto {
  const { sections, copy, heroTechs, socialImage }: SiteSettingsProps = settings.snapshot();
  const text = (pair: TextPair | null): string | null => pair?.[locale] ?? null;
  const image: MediaRecord | undefined = socialImage === null ? undefined : media.get(socialImage);
  const cv: MediaRecord | undefined = media.get(settings.cvIn(locale) ?? '');
  return {
    sections: sections.map((section: SiteSection): SiteSettingsDto['sections'][number] => ({
      key: section.key,
      visible: section.visible,
      title: text(section.title),
      menu: text(section.menu),
      intro: text(section.intro),
      link: text(section.link),
    })),
    copy: Object.fromEntries(
      Object.entries(copy).map(([key, pair]: [string, TextPair]): [string, string] => [
        key,
        pair[locale],
      ]),
    ) as Partial<Record<SiteCopyKeyDto, string>>,
    heroTechs: [...heroTechs],
    socialImage: image === undefined ? null : toPublicImage(image),
    cv: cv === undefined ? null : { url: fileSrc(cv), bytes: cv.bytes },
    availability: text(settings.availabilityOn(day)),
  };
}
