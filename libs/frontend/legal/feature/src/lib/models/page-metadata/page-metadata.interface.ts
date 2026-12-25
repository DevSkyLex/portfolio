import type { LegalDocumentKind } from '@internal/legal-web-feature/lib/models/legal-document/legal-document-kind.type';

/**
 * Interface PageMetadata
 *
 * @description
 * Port that writes the search and sharing metadata of a page (D42). The content context owns them, so the shell binds this
 * port to its service with `PAGE_METADATA`, and puts the texts of the owner before those of the page (D61).
 */
export interface PageMetadata {
  /**
   * Writes the title, the description, the canonical address, the languages and the share image of a page.
   * It may read signals: call it from an effect.
   */
  website(page: {
    /** Document of the page, which tells whose texts to look for. */
    readonly kind: LegalDocumentKind;
    /** Title of the page, unless the owner wrote one. */
    readonly title: string;
    /** Description of the page, unless the owner wrote one. */
    readonly description: string;
    /** Path without its language. */
    readonly path: string;
  }): void;

  /** Removes them, for the next page. */
  clear(): void;
}
