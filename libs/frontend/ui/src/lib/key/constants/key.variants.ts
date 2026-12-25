import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Constant keyVariants
 *
 * @description
 * Body of a key of the first screen (D59), whose lip shows under its face: 28 px wide beside the text of a list (`sm`),
 * 48 px beside a value (`md`), 64 px alone (`lg`).
 */
export const keyVariants = cva('block shrink-0 bg-border-control forced-colors:border', {
  variants: {
    size: {
      sm: 'h-7.5 w-7 rounded-[9px] px-0.5 pt-px pb-1',
      md: 'h-12.5 w-12 rounded-[13px] px-0.75 pt-px pb-1.75',
      lg: 'h-16.5 w-16 rounded-[17px] px-1 pt-0.5 pb-2.25',
    },
  },
  defaultVariants: { size: 'md' },
});

/**
 * Constant keyFaceVariants
 *
 * @description
 * Face of the key, where its icon stands in the colour of the site. It goes down under the pointer when the key belongs to
 * a link or a button.
 */
export const keyFaceVariants = cva(
  'flex size-full items-center justify-center bg-surface-raised text-brand inset-shadow-2xs inset-shadow-fg/15 transition-transform duration-(--dur-pop) ease-orbit motion-reduce:transition-none',
  {
    variants: {
      size: {
        sm: 'rounded-[7px] in-[a:hover]:translate-y-px in-[button:hover]:translate-y-px',
        md: 'rounded-[10px] in-[a:hover]:translate-y-0.75 in-[button:hover]:translate-y-0.75',
        lg: 'rounded-[13px] in-[a:hover]:translate-y-1 in-[button:hover]:translate-y-1',
      },
    },
    defaultVariants: { size: 'md' },
  },
);

/**
 * Type KeySize
 *
 * @description
 * Widths of a key.
 */
export type KeySize = NonNullable<VariantProps<typeof keyVariants>['size']>;
