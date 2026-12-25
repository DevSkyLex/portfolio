import type { ArchitectureBlockDto } from '@vfortin/content-contracts';
import type { ArticleArchitecture } from '@vfortin/content-web-model';

/**
 * Function toArchitecture
 *
 * @description
 * Maps an architecture diagram laid out by the content service, of a published article or of the
 * preview of the editor (D40).
 *
 * @param {ArchitectureBlockDto} block - Diagram of the contract.
 *
 * @returns {ArticleArchitecture} View model, with the same geometry.
 */
export function toArchitecture(block: ArchitectureBlockDto): ArticleArchitecture {
  const { source, description, width, height, groups, nodes, links }: ArchitectureBlockDto = block;
  return { kind: 'architecture', source, description, width, height, groups, nodes, links };
}
