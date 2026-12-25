import { type Provider, inject } from '@angular/core';
import {
  PageSeoService,
  SiteContentService,
  SiteCopyService,
} from '@vfortin/content-web-data-access';
import {
  COOKIE_PREFERENCES,
  LEGAL_DOCUMENTS,
  type LegalDocumentSource,
  PAGE_METADATA,
  type PageMetadata,
} from '@vfortin/legal-web-feature';
import { ConsentService } from '@internal/web-shell/lib/consent/consent.service';

/**
 * Function provideLegalDocuments
 *
 * @description
 * Binds the legal pages' port to the content snapshot: the documents are content (edited on the
 * « Légal » administration page), and the legal context reads no content library, so the shell
 * composes the two (boundaries.md). Mounted on the public routes guarded by `publicContentGuard`, so
 * the snapshot is read before a page asks for its document.
 *
 * @returns {Provider} `LEGAL_DOCUMENTS` provider.
 */
export function provideLegalDocuments(): Provider {
  return {
    provide: LEGAL_DOCUMENTS,
    useFactory: (): LegalDocumentSource => {
      const content: SiteContentService = inject<SiteContentService>(SiteContentService);
      // The content view model is structurally the legal one: no mapping, no shared type.
      return {
        document: (
          kind: Parameters<LegalDocumentSource['document']>[0],
        ): ReturnType<LegalDocumentSource['document']> => content.legal(kind),
      };
    },
  };
}

/**
 * Function provideCookiePreferences
 *
 * @description
 * Binds the privacy page's « Gérer les cookies » port to the consent service (D48); the legal context
 * reads no shell code, as for `LEGAL_DOCUMENTS`.
 *
 * @returns {Provider} `COOKIE_PREFERENCES` provider.
 */
export function provideCookiePreferences(): Provider {
  return { provide: COOKIE_PREFERENCES, useExisting: ConsentService };
}

/**
 * Function provideLegalMetadata
 *
 * @description
 * Binds the search metadata of the legal pages to the service that writes those of the content pages (D42). The title
 * and the description that the owner wrote for a document replace those of its page (D61): the legal context reads no
 * settings, as it reads no snapshot.
 *
 * @returns {Provider} `PAGE_METADATA` provider.
 */
export function provideLegalMetadata(): Provider {
  return {
    provide: PAGE_METADATA,
    useFactory: (): PageMetadata => {
      const seo: PageSeoService = inject<PageSeoService>(PageSeoService);
      const copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);
      return {
        website: ({
          kind,
          title,
          description,
          path,
        }: Parameters<PageMetadata['website']>[0]): void =>
          seo.website({
            title: copy.text(`seo.${kind}.title`) ?? title,
            description: copy.text(`seo.${kind}.description`) ?? description,
            path,
          }),
        clear: (): void => seo.clear(),
      };
    },
  };
}
