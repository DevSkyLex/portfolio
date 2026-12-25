import { SITE_MARK } from '@internal/web-shell/lib/layout/site-layout/components/site-logo/constants/site-mark.constants';
import { siteIconUri } from '@internal/web-shell/lib/site-icon/utils/site-icon-uri/site-icon-uri.utils';

describe('siteIconUri', (): void => {
  /** Drawing behind the address. */
  function drawing(hues: readonly [string, string]): SVGSVGElement {
    const address: string = siteIconUri(hues);
    expect(address).toMatch(/^data:image\/svg\+xml,[^#"'<>\s]+$/);
    const page: Document = new DOMParser().parseFromString(
      decodeURIComponent(address.slice(address.indexOf(',') + 1)),
      'image/svg+xml',
    );
    return page.documentElement as unknown as SVGSVGElement;
  }

  it('draws the three bands of the mark in the two hues and their middle', (): void => {
    const icon: SVGSVGElement = drawing(['#f0215a', '#a62bea']);
    expect(
      [...icon.querySelectorAll('path')].map((band: Element): string | null =>
        band.getAttribute('d'),
      ),
    ).toEqual([SITE_MARK.top, SITE_MARK.middle, SITE_MARK.bottom]);
    const style: string | undefined = icon.querySelector('style')?.textContent;
    expect(style).toContain('.b0{fill:#f0215a}');
    expect(style).toContain('.b1{fill:color-mix(in srgb,#f0215a,#a62bea)}');
    expect(style).toContain('.b2{fill:oklch(from #a62bea var(--l) c h)}');
  });

  it('knows the ink of both themes, for a neutral technology', (): void => {
    const style: string | undefined = drawing(['var(--fg)', 'var(--fg)']).querySelector(
      'style',
    )?.textContent;
    expect(style).toMatch(/svg\{--fg:#f8f8f8;.*prefers-color-scheme:light\)\{svg\{--fg:#0a0a0a;/);
  });
});
