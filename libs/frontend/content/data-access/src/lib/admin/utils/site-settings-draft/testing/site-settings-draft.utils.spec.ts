import type { AdminSiteSettingsDto } from '@vfortin/content-contracts';
import { toAdminSiteSettings } from '@internal/content-web-data-access/lib/admin/adapters/admin-site-settings/admin-site-settings.adapter';
import { SITE_COPY_LIMITS } from '@internal/content-web-data-access/lib/admin/constants/site-settings.constants';
import type { SiteSettingsDraft } from '@internal/content-web-data-access/lib/admin/models/site-settings-draft/site-settings-draft.interface';
import {
  toSiteSettingsDraft,
  toSiteSettingsRequest,
} from '@internal/content-web-data-access/lib/admin/utils/site-settings-draft/site-settings-draft.utils';

/**
 * Constant DTO
 *
 * @description
 * Settings that replace a title, a text, the hero technologies, the image and the availability.
 *
 * @type {AdminSiteSettingsDto}
 */
const DTO: AdminSiteSettingsDto = {
  sections: [
    {
      key: 'projects',
      visible: true,
      title: { fr: 'Travaux', en: 'Work' },
      menu: null,
      intro: null,
      link: null,
    },
    { key: 'contact', visible: true, title: null, menu: null, intro: null, link: null },
  ],
  copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } },
  heroTechs: ['vue'],
  socialImage: '8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f',
  cv: { fr: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d', en: null },
  availability: { text: { fr: 'Disponible', en: 'Available' }, until: '2027-03-31' },
  media: [
    {
      id: '8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f',
      kind: 'image',
      src: '/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f.webp',
      width: 1200,
      height: 630,
      bytes: 1000,
    },
  ],
  version: 4,
};

describe('toSiteSettingsDraft', (): void => {
  it('gives every text a pair, empty when the text of the site stays', (): void => {
    const draft: SiteSettingsDraft = toSiteSettingsDraft(toAdminSiteSettings(DTO));
    expect(draft.sections[0]).toMatchObject({
      key: 'projects',
      title: { fr: 'Travaux', en: 'Work' },
      menu: { fr: '', en: '' },
    });
    expect(Object.keys(draft.copy)).toEqual(Object.keys(SITE_COPY_LIMITS));
    expect(draft.copy['hero.hello']).toEqual({ fr: 'Bonjour', en: 'Hello' });
    expect(draft.copy['seo.home.title']).toEqual({ fr: '', en: '' });
    expect(draft).toMatchObject({
      heroTechs: ['vue'],
      socialImage: DTO.socialImage,
      cv: { fr: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d', en: '' },
      availability: { fr: 'Disponible', en: 'Available' },
      availableUntil: '2027-03-31',
    });
  });

  it('reads missing image and availability as empty', (): void => {
    expect(
      toSiteSettingsDraft(toAdminSiteSettings({ ...DTO, socialImage: null, availability: null })),
    ).toMatchObject({
      socialImage: '',
      availability: { fr: '', en: '' },
      availableUntil: '',
    });
  });

  it('reads a content service older than the CV as having none', (): void => {
    const older: Partial<AdminSiteSettingsDto> = { ...DTO };
    delete older.cv;
    expect(toSiteSettingsDraft(toAdminSiteSettings(older as AdminSiteSettingsDto)).cv).toEqual({
      fr: '',
      en: '',
    });
  });
});

describe('toSiteSettingsRequest', (): void => {
  it('gives unchanged settings back', (): void => {
    expect(toSiteSettingsRequest(toSiteSettingsDraft(toAdminSiteSettings(DTO)))).toEqual({
      sections: DTO.sections,
      copy: DTO.copy,
      heroTechs: DTO.heroTechs,
      socialImage: DTO.socialImage,
      cv: DTO.cv,
      availability: DTO.availability,
    });
  });

  it('trims the texts and drops the blank ones with their last day', (): void => {
    const draft: SiteSettingsDraft = toSiteSettingsDraft(toAdminSiteSettings(DTO));
    draft.copy['hero.hello'] = { fr: ' ', en: '' };
    draft.copy['contact.send'] = { fr: ' Envoyer ', en: ' Send ' };
    draft.availability = { fr: ' ', en: ' ' };
    draft.heroTechs = [' vue ', ''];
    draft.socialImage = '';
    expect(toSiteSettingsRequest(draft)).toMatchObject({
      copy: { 'contact.send': { fr: 'Envoyer', en: 'Send' } },
      availability: null,
      heroTechs: ['vue'],
      socialImage: null,
    });
    expect(toSiteSettingsRequest(draft).copy).not.toHaveProperty('hero.hello');
  });

  it('keeps an availability without end and a text written in one language', (): void => {
    const draft: SiteSettingsDraft = toSiteSettingsDraft(toAdminSiteSettings(DTO));
    draft.availableUntil = '';
    draft.copy['articles.title'] = { fr: 'Carnet', en: ' ' };
    const request: ReturnType<typeof toSiteSettingsRequest> = toSiteSettingsRequest(draft);
    expect(request.availability?.until).toBeNull();
    expect(request.copy['articles.title']).toEqual({ fr: 'Carnet', en: '' });
  });
});
