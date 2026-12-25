import type { SkillColumn } from '@vfortin/content-web-model';
import type { StackLayers } from '@internal/content-web-ui/lib/stack-layers/models/stack-layers/stack-layers.interface';
import type { TechDomain } from '@internal/content-web-ui/lib/tech/models/tech-domain/tech-domain.type';
import { techDomain } from '@internal/content-web-ui/lib/tech/utils/tech-domain/tech-domain.utils';

/**
 * Function stackLayers
 *
 * @description
 * Technology of each layer that `content-stack-layers` draws: the first of the columns for the interface, the
 * API and the database. The mobile application stands for a missing web interface.
 *
 * @param {readonly SkillColumn[]} rows - Columns of the skills section.
 *
 * @returns {StackLayers | null} The three technologies, or `null` when a layer has none.
 */
export function stackLayers(rows: readonly SkillColumn[]): StackLayers | null {
  const keys: string[] = rows.flatMap((row: SkillColumn): string[] =>
    row.techs.map((tech): string => tech.key),
  );
  const first = (domain: TechDomain): string | undefined =>
    keys.find((key: string): boolean => techDomain(key) === domain);
  const face: string | undefined = first('interface') ?? first('mobile');
  const api: string | undefined = first('api');
  const database: string | undefined = first('database');
  return face === undefined || api === undefined || database === undefined
    ? null
    : { face, api, database };
}
