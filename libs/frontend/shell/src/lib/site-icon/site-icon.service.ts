import { afterRenderEffect, DOCUMENT, inject, Injectable } from '@angular/core';
import { SiteTintService } from '@vfortin/content-web-feature';
import { siteIconUri } from '@internal/web-shell/lib/site-icon/utils/site-icon-uri/site-icon-uri.utils';

/**
 * Service SiteIconService
 * @class SiteIconService
 *
 * @description
 * Gives the icon of the site, in the tab of the browser, the colour of the logo (D59). In the browser only: the page of
 * the server keeps the address of the files, the only icons that a search engine takes.
 */
@Injectable({ providedIn: 'root' })
export class SiteIconService {
  // #region Constructor
  public constructor() {
    const document: Document = inject<Document>(DOCUMENT);
    const tint: SiteTintService = inject<SiteTintService>(SiteTintService);
    /** Address of the file, that the page of the server gives. */
    let file: string | null = null;
    afterRenderEffect((): void => {
      const hues: readonly [string, string] | null = tint.hues();
      const [icon, ...others]: HTMLLinkElement[] = [
        ...document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"]'),
      ];
      if (!icon) return;
      file ??= icon.getAttribute('href');
      const address: string | null = hues ? siteIconUri(hues) : file;
      if (address === null || address === icon.getAttribute('href')) return;
      icon.setAttribute('href', address);
      // A browser that prefers the other format would keep its colours.
      for (const other of others) other.remove();
    });
  }
  // #endregion
}
