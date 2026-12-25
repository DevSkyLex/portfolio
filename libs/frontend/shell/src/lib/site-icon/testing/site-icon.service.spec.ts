import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SiteTintService } from '@vfortin/content-web-feature';
import { SiteIconService } from '@internal/web-shell/lib/site-icon/site-icon.service';
import { siteIconUri } from '@internal/web-shell/lib/site-icon/utils/site-icon-uri/site-icon-uri.utils';

describe('SiteIconService', (): void => {
  const FILES: string =
    '<link rel="icon" type="image/svg+xml" href="favicon.svg"><link rel="icon" type="image/x-icon" href="favicon.ico" sizes="any">';

  /** Addresses of the icons of the page. */
  function icons(): (string | null)[] {
    return [...document.head.querySelectorAll('link[rel="icon"]')].map(
      (icon: Element): string | null => icon.getAttribute('href'),
    );
  }

  beforeEach((): void => document.head.insertAdjacentHTML('beforeend', FILES));

  afterEach((): void => {
    document.documentElement.removeAttribute('data-tint');
    document.documentElement.removeAttribute('style');
    for (const icon of document.head.querySelectorAll('link[rel="icon"]')) icon.remove();
  });

  it('keeps the files until a technology lends its hues, then follows them', async (): Promise<void> => {
    TestBed.inject(SiteIconService);
    const tint: SiteTintService = TestBed.inject(SiteTintService);
    const page: ApplicationRef = TestBed.inject(ApplicationRef);
    page.tick();
    expect(icons()).toEqual(['favicon.svg', 'favicon.ico']);
    for (const [tech, hue] of [
      ['postgresql', '#4169e1'],
      ['nestjs', '#e0234e'],
    ] as const) {
      tint.keep(tech);
      await page.whenStable();
      expect(icons()).toEqual([siteIconUri([hue, hue])]);
    }
    // Let go, the key leaves its colour to the site.
    tint.keep(null);
    await page.whenStable();
    expect(icons()).toEqual([siteIconUri(['#e0234e', '#e0234e'])]);
  });
});
