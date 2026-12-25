import { z } from 'zod/mini';

/**
 * Constant ARCHITECTURE_LIMITS
 *
 * @description
 * Bounds of the source of an `architecture` code block (D40 architecture revision), mirrored by the
 * domain's `ARCHITECTURE_LIMITS` (the architecture layout presenter spec compares them): characters of
 * the source and of each text, nodes, links, levels of nested groups and errors reported at once.
 */
export const ARCHITECTURE_LIMITS = {
  source: 10_000,
  nodes: 40,
  links: 60,
  depth: 3,
  label: 40,
  note: 40,
  linkLabel: 30,
  description: 300,
  icon: 80,
  errors: 20,
} as const;

/**
 * Constant ARCHITECTURE_ERROR_CODES
 *
 * @description
 * Stable codes of the errors of a diagram source, mirrored by the domain like the limits. Beside its
 * line an error carries `name` (the name, path or attribute at fault), `value` (the refused text) or
 * `max` (the limit passed) when its code has one:
 *
 * - `source-too-long` (`max`), `empty` (no node), `too-many-nodes` (`max`), `too-many-links` (`max`);
 * - `unterminated-string`, `unexpected-character` (`value`), `unclosed-attributes` (`name`);
 * - `unclosed-group` (`name`), `unexpected-close`, `empty-group` (`name`), `too-deep` (`name`, `max`);
 * - `invalid-name`, `duplicate-name`, `unknown-name`, `missing-label` (`name`), `too-long` (`name`,
 *   `max`);
 * - `unknown-attribute`, `duplicate-attribute` (`name`), `invalid-value` (`name`, `value`);
 * - `invalid-link` (`value`), `self-link` (`name`: an element linked to itself or to its own group).
 */
export const ARCHITECTURE_ERROR_CODES = [
  'source-too-long',
  'empty',
  'unterminated-string',
  'unexpected-character',
  'unclosed-attributes',
  'unclosed-group',
  'unexpected-close',
  'empty-group',
  'too-deep',
  'invalid-name',
  'duplicate-name',
  'unknown-name',
  'missing-label',
  'too-long',
  'unknown-attribute',
  'duplicate-attribute',
  'invalid-value',
  'invalid-link',
  'self-link',
  'too-many-nodes',
  'too-many-links',
] as const;

/**
 * Constant Pixels
 *
 * @description
 * Coordinate or size in CSS pixels at the default text size, from the top left corner of the drawing.
 */
const Pixels = z.int().check(z.minimum(0));

/**
 * Constant Box
 *
 * @description
 * Place and size of a group or a node.
 */
const Box = {
  x: Pixels,
  y: Pixels,
  width: z.int().check(z.positive()),
  height: z.int().check(z.positive()),
} as const;

/**
 * Constant ArchitectureGroupSchema
 *
 * @description
 * Placed group; a group comes before the groups it holds, so drawing in order stacks them right. Its
 * title takes the first 44 px of its height.
 */
const ArchitectureGroupSchema = z.object({
  label: z.string().check(z.minLength(1)),
  icon: z.nullable(z.string()),
  ...Box,
});

/**
 * Constant ArchitectureNodeSchema
 *
 * @description
 * Placed node. `icon` is a technology key or a generic icon name; the page shows none for a name it
 * does not know.
 */
const ArchitectureNodeSchema = z.object({
  label: z.string().check(z.minLength(1)),
  note: z.nullable(z.string()),
  icon: z.nullable(z.string()),
  shape: z.enum(['card', 'store', 'person']),
  ...Box,
});

/**
 * Constant ArchitectureLinkSchema
 *
 * @description
 * Routed link: horizontal and vertical segments from the element `from` to the element `to`, named by
 * their labels for the text alternative. `ends` tells where the arrow heads are: at the last point,
 * at both ends, or nowhere. The box of a label is 18 px high.
 */
const ArchitectureLinkSchema = z.object({
  points: z.array(z.tuple([Pixels, Pixels])).check(z.minLength(2)),
  label: z.nullable(
    z.object({
      text: z.string().check(z.minLength(1)),
      x: Pixels,
      y: Pixels,
      width: z.int().check(z.positive()),
    }),
  ),
  style: z.enum(['solid', 'dashed']),
  ends: z.enum(['to', 'both', 'none']),
  from: z.string().check(z.minLength(1)),
  to: z.string().check(z.minLength(1)),
});

/**
 * Constant ArchitectureBlockSchema
 *
 * @description
 * Architecture diagram laid out by the service (D40 architecture revision): a block of the public
 * article document, and the preview of the editor. `description` is its visible caption; only a
 * preview may leave it empty.
 */
export const ArchitectureBlockSchema = z.object({
  type: z.literal('architecture'),
  source: z.string().check(z.maxLength(ARCHITECTURE_LIMITS.source)),
  description: z.string().check(z.maxLength(ARCHITECTURE_LIMITS.description)),
  width: z.int().check(z.positive()),
  height: z.int().check(z.positive()),
  groups: z.array(ArchitectureGroupSchema),
  nodes: z
    .array(ArchitectureNodeSchema)
    .check(z.minLength(1), z.maxLength(ARCHITECTURE_LIMITS.nodes)),
  links: z.array(ArchitectureLinkSchema).check(z.maxLength(ARCHITECTURE_LIMITS.links)),
});

/**
 * Type ArchitectureBlockDto
 * @type ArchitectureBlockDto
 *
 * @description
 * Laid out architecture diagram.
 */
export type ArchitectureBlockDto = z.infer<typeof ArchitectureBlockSchema>;

/**
 * Constant ArchitectureErrorSchema
 *
 * @description
 * Error of a diagram source with its 1-based line (`ARCHITECTURE_ERROR_CODES`).
 */
export const ArchitectureErrorSchema = z.object({
  line: z.int().check(z.minimum(1)),
  code: z.enum(ARCHITECTURE_ERROR_CODES),
  name: z.optional(z.string()),
  value: z.optional(z.string()),
  max: z.optional(z.int()),
});

/**
 * Type ArchitectureErrorDto
 * @type ArchitectureErrorDto
 *
 * @description
 * Error of a diagram source.
 */
export type ArchitectureErrorDto = z.infer<typeof ArchitectureErrorSchema>;

/**
 * Type ArchitectureErrorCodeDto
 * @type ArchitectureErrorCodeDto
 *
 * @description
 * One of `ARCHITECTURE_ERROR_CODES`.
 */
export type ArchitectureErrorCodeDto = (typeof ARCHITECTURE_ERROR_CODES)[number];

/**
 * Constant ArchitecturePreviewRequestSchema
 *
 * @description
 * Body of `POST /api/content/admin/diagrams/architecture`: the source as typed, never trimmed, so that
 * the lines of the errors are those of the editor.
 */
export const ArchitecturePreviewRequestSchema = z.object({
  source: z.string().check(z.maxLength(ARCHITECTURE_LIMITS.source)),
});

/**
 * Type ArchitecturePreviewRequest
 * @type ArchitecturePreviewRequest
 *
 * @description
 * Validated preview request.
 */
export type ArchitecturePreviewRequest = z.infer<typeof ArchitecturePreviewRequestSchema>;

/**
 * Constant ArchitecturePreviewDtoSchema
 *
 * @description
 * Preview of a diagram: its drawing, or the errors of its source in line order. A source that does not
 * parse is an expected answer (200), not a problem.
 */
export const ArchitecturePreviewDtoSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), diagram: ArchitectureBlockSchema }),
  z.object({
    ok: z.literal(false),
    errors: z
      .array(ArchitectureErrorSchema)
      .check(z.minLength(1), z.maxLength(ARCHITECTURE_LIMITS.errors)),
  }),
]);

/**
 * Type ArchitecturePreviewDto
 * @type ArchitecturePreviewDto
 *
 * @description
 * Answer of the diagram preview.
 */
export type ArchitecturePreviewDto = z.infer<typeof ArchitecturePreviewDtoSchema>;
