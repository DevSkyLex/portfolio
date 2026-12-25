import { TestBed } from '@angular/core/testing';
import type { SiteSettings } from '@vfortin/content-web-model';
import { SiteCopyService } from '@internal/content-web-data-access/lib/services/site-copy/site-copy.service';

describe('SiteCopyService', (): void => {
  it('leaves every text to the site before a snapshot is read', (): void => {
    const copy: SiteCopyService = TestBed.inject<SiteCopyService>(SiteCopyService);
    expect(copy.text('notFound.title')).toBeNull();
    expect(copy.settings().sections).toHaveLength(6);
    expect(copy.section('faq')).toEqual({
      key: 'faq',
      visible: true,
      title: null,
      menu: null,
      intro: null,
      link: null,
    });
  });

  it('serves the published texts and sections', (): void => {
    const copy: SiteCopyService = TestBed.inject<SiteCopyService>(SiteCopyService);
    const settings: SiteSettings = {
      sections: [
        { key: 'faq', visible: false, title: 'Questions', menu: 'Aide', intro: null, link: null },
      ],
      copy: { 'contact.send': 'Envoyer' },
      heroTechs: [],
      socialImage: null,
      cv: null,
      availability: null,
    };
    copy.publish(settings);
    expect(copy.text('contact.send')).toBe('Envoyer');
    expect(copy.text('contact.sentTitle')).toBeNull();
    expect(copy.section('faq')).toEqual(settings.sections[0]);
    expect(copy.section('about').visible).toBe(true);
  });
});
