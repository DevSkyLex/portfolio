import { DestroyRef, effect, inject } from '@angular/core';
import type { PageMetadata } from '@internal/legal-web-feature/lib/models/page-metadata/page-metadata.interface';
import { PAGE_METADATA } from '@internal/legal-web-feature/lib/tokens/page-metadata/page-metadata.token';

/**
 * Function describePage
 *
 * @description
 * Writes the metadata of the page that calls it, and removes them when it leaves. Runs in an injection context.
 *
 * @param {Parameters<PageMetadata['website']>[0]} page - Document, title, description and path without its language.
 *
 * @returns {void}
 */
export function describePage(page: Parameters<PageMetadata['website']>[0]): void {
  const metadata: PageMetadata = inject<PageMetadata>(PAGE_METADATA);
  effect((): void => metadata.website(page));
  inject<DestroyRef>(DestroyRef).onDestroy((): void => metadata.clear());
}
