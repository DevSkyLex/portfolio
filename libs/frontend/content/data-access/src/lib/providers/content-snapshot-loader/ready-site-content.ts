import { inject, LOCALE_ID } from '@angular/core';
import type { SiteLocale } from '@vfortin/content-web-model';
import { SiteContentService } from '@internal/content-web-data-access/lib/services/site-content/site-content.service';
import { CONTENT_SNAPSHOTS } from '@internal/content-web-data-access/lib/tokens/content-snapshot/content-snapshots.token';
import { localeOf } from '@internal/content-web-data-access/lib/utils/site-locale/site-locale.utils';

/**
 * Function readySiteContent
 *
 * @description
 * Public content that `loadSiteContent` has already read, for what must neither ask for it nor wait for it.
 *
 * @returns {SiteContentService | null} Content of the active locale; null when it is not there or cannot be read.
 */
export function readySiteContent(): SiteContentService | null {
  const snapshots: Partial<Record<SiteLocale, unknown>> =
    inject<Partial<Record<SiteLocale, unknown>>>(CONTENT_SNAPSHOTS);
  if (!Object.hasOwn(snapshots, localeOf(inject<string>(LOCALE_ID)))) return null;
  try {
    return inject<SiteContentService>(SiteContentService);
  } catch {
    // The guards of the pages that read the content answer for it.
    return null;
  }
}
