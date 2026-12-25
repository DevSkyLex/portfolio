import { z } from 'zod/mini';
import { textPairSchema } from '@internal/content-contracts/lib/text-pair.contract';

/**
 * Constant SKILL_GROUP_LIMITS
 *
 * @description
 * Bounds of the skill groups, mirrored by the domain's `SKILL_GROUP_LIMITS` (D10): number of groups,
 * longest trimmed name and usage per language, technologies per group.
 */
export const SKILL_GROUP_LIMITS = {
  groups: 6,
  domain: 40,
  usage: 160,
  techs: 8,
} as const;

/**
 * Constant SkillGroupRequestSchema
 *
 * @description
 * One group of the wanted list. `id` names a stored group to keep; a group without one, or with one
 * that is no longer stored, is new.
 */
const SkillGroupRequestSchema = z.object({
  id: z.optional(z.string().check(z.minLength(1), z.maxLength(64))),
  domain: textPairSchema(SKILL_GROUP_LIMITS.domain),
  usage: textPairSchema(SKILL_GROUP_LIMITS.usage),
  techs: z.array(z.string().check(z.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/))).check(
    z.minLength(1),
    z.maxLength(SKILL_GROUP_LIMITS.techs),
    z.refine((techs: readonly string[]): boolean => new Set(techs).size === techs.length, {
      message: 'Each technology may appear only once.',
    }),
  ),
});

/**
 * Constant SkillsRequestSchema
 *
 * @description
 * Body of a revision: the whole list in its wanted order. An empty one lets the site show the columns
 * drawn from the projects.
 */
export const SkillsRequestSchema = z.object({
  groups: z.array(SkillGroupRequestSchema).check(
    z.maxLength(SKILL_GROUP_LIMITS.groups),
    z.refine(
      (groups: readonly { readonly id?: string | undefined }[]): boolean => {
        const ids: string[] = groups.flatMap((group): string[] => (group.id ? [group.id] : []));
        return new Set(ids).size === ids.length;
      },
      { message: 'Each group may appear only once.' },
    ),
  ),
});

/**
 * Type SkillsRequest
 * @type SkillsRequest
 *
 * @description
 * Validated revision of the skill groups.
 */
export type SkillsRequest = z.infer<typeof SkillsRequestSchema>;

/**
 * Constant AdminSkillsDtoSchema
 *
 * @description
 * Groups in their order, with the list version (also its `ETag`).
 */
export const AdminSkillsDtoSchema = z.object({
  groups: z.array(z.extend(SkillGroupRequestSchema, { id: z.string().check(z.minLength(1)) })),
  version: z.int().check(z.minimum(1)),
});

/**
 * Type AdminSkillsDto
 * @type AdminSkillsDto
 *
 * @description
 * Administration skill groups.
 */
export type AdminSkillsDto = z.infer<typeof AdminSkillsDtoSchema>;

/**
 * Constant SKILLS_ERROR_CODES
 *
 * @description
 * Problem codes of the skill groups besides `request.invalid` (400) and
 * `request.precondition-required` (428): a stale list version (412) and an invalid value (422).
 */
export const SKILLS_ERROR_CODES = {
  versionMismatch: 'content.version-mismatch',
  invalidValue: 'content.invalid-value',
} as const;
