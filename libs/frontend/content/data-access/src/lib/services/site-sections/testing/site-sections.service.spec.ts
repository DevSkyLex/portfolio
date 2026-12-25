import { TestBed } from '@angular/core/testing';
import { SiteSectionsService } from '@internal/content-web-data-access/lib/services/site-sections/site-sections.service';

describe('SiteSectionsService', (): void => {
  it('lists the projects alone, without a page of questions, before a snapshot is read', (): void => {
    const sections: SiteSectionsService = TestBed.inject<SiteSectionsService>(SiteSectionsService);
    expect(sections.optional()).toEqual(['projects']);
    expect(sections.faqPage()).toBe(false);
  });

  it('keeps the page of the questions that the home page does not show', (): void => {
    const sections: SiteSectionsService = TestBed.inject<SiteSectionsService>(SiteSectionsService);
    sections.publish(['journey', 'projects'], true);
    expect(sections.optional()).toEqual(['journey', 'projects']);
    expect(sections.faqPage()).toBe(true);
    sections.publish(['faq', 'projects']);
    expect(sections.faqPage()).toBe(true);
    sections.publish(['projects']);
    expect(sections.faqPage()).toBe(false);
  });
});
