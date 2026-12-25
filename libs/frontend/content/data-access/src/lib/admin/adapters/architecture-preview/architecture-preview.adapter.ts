import type { ArchitecturePreviewDto } from '@vfortin/content-contracts';
import { toArchitecture } from '@internal/content-web-data-access/lib/adapters/architecture/architecture.adapter';
import type { ArchitecturePreview } from '@internal/content-web-data-access/lib/admin/models/architecture-preview/architecture-preview.type';

/**
 * Function toArchitecturePreview
 *
 * @description
 * Maps the answer of the diagram preview; a source that does not parse is an answer like another.
 *
 * @param {ArchitecturePreviewDto} preview - Answer of the API.
 *
 * @returns {ArchitecturePreview} Drawing, or errors of the source.
 */
export function toArchitecturePreview(preview: ArchitecturePreviewDto): ArchitecturePreview {
  return preview.ok
    ? { ok: true, diagram: toArchitecture(preview.diagram) }
    : { ok: false, errors: preview.errors };
}
