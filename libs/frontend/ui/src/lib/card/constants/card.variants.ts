import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Constant cardVariants
 *
 * @description
 * Class recipe for card surfaces, with raised default, inset sunk, and border-only outline variants.
 */
export const cardVariants = cva(
  'group/card flex min-w-0 flex-col gap-(--card-space) rounded-xl py-(--card-space) text-fg',
  {
    variants: {
      variant: {
        // Use the raised filled surface for the default card treatment.
        default: 'bg-surface-raised',
        // Use an inset surface when the card sits within another raised surface.
        sunk: 'bg-surface-sunk',
        outline: 'border border-border',
      },
      // One inset for the block padding, the gaps and the sides of every part.
      size: {
        md: '[--card-space:1.5rem]',
        sm: '[--card-space:1.25rem] @max-[640px]:[--card-space:1rem]',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  },
);

/**
 * Type CardVariant
 * @type CardVariant
 *
 * @description
 * Surface treatments available to card hosts.
 *
 * @type {'default' | 'sunk' | 'outline'}
 */
export type CardVariant = NonNullable<VariantProps<typeof cardVariants>['variant']>;

/**
 * Type CardSize
 * @type CardSize
 *
 * @description
 * Supported insets of a card: 24 px, or 20 px in a dense page (16 px on a phone).
 *
 * @type {NonNullable<VariantProps<typeof cardVariants>['size']>}
 */
export type CardSize = NonNullable<VariantProps<typeof cardVariants>['size']>;
