import { InjectionToken } from '@angular/core';
import type { PageMetadata } from '@internal/legal-web-feature/lib/models/page-metadata/page-metadata.interface';

/**
 * Constant PAGE_METADATA
 *
 * @description
 * Metadata of the legal pages (D42), provided by the shell. Required: their routes have no title, so without
 * it a page would keep the one of the previous page.
 *
 * @type {InjectionToken<PageMetadata>}
 */
export const PAGE_METADATA: InjectionToken<PageMetadata> = new InjectionToken<PageMetadata>(
  'PAGE_METADATA',
);
