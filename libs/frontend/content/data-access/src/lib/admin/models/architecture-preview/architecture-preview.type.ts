import type { ArticleArchitecture } from '@vfortin/content-web-model';
import type { ArchitectureError } from '@internal/content-web-data-access/lib/admin/models/architecture-preview/architecture-error.type';

/**
 * Type ArchitecturePreview
 * @type ArchitecturePreview
 *
 * @description
 * What a diagram source gives before it is saved: the drawing of the public page, whose `description` is
 * empty when the source has none, or the errors of the source in line order.
 */
export type ArchitecturePreview =
  | { readonly ok: true; readonly diagram: ArticleArchitecture }
  | { readonly ok: false; readonly errors: readonly ArchitectureError[] };
