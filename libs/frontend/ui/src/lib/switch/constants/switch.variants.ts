import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Constant switchVariants
 * @constant
 *
 * @description
 * Defines the switch track states, focus treatment and pseudo-element thumb transitions for each supported size.
 *
 * @type {(props?: ({ size?: 'sm' | 'md' | null | undefined } & import('class-variance-authority/types').ClassProp) | undefined) => string}
 */
export const switchVariants = cva(
  [
    'relative inline-flex shrink-0 cursor-pointer items-center rounded-full border border-border-field bg-surface-sunk',
    'transition-[background-color,border-color,outline-color] duration-(--dur-pop) ease-orbit',
    'hover:not-aria-checked:border-border-hover aria-checked:border-fg aria-checked:bg-fill',
    'outline-2 outline-offset-0 outline-transparent focus-visible:outline-accent/55',
    'aria-invalid:border-danger',
    'disabled:cursor-not-allowed disabled:opacity-50',
    // On a touch screen the target grows to 40 px around the track.
    'pointer-coarse:after:absolute',
    'before:block before:rounded-full before:bg-fg-muted before:transition-[translate,background-color] before:duration-(--dur-pop) before:ease-orbit',
    'aria-checked:before:bg-surface motion-reduce:transition-none motion-reduce:before:transition-none',
    // Forced colours paint every background alike: the thumb and the checked track name theirs.
    'forced-colors:before:bg-[ButtonText] forced-colors:aria-checked:bg-[Highlight] forced-colors:aria-checked:before:bg-[HighlightText]',
  ],
  {
    variants: {
      size: {
        sm: 'h-5 w-8 p-0.5 before:size-3.5 aria-checked:before:translate-x-3 rtl:aria-checked:before:-translate-x-3 pointer-coarse:after:-inset-x-1.25 pointer-coarse:after:-inset-y-2.75',
        md: 'h-6 w-10 p-[3px] before:size-4 aria-checked:before:translate-x-4 rtl:aria-checked:before:-translate-x-4 pointer-coarse:after:-inset-x-px pointer-coarse:after:-inset-y-2.25',
      },
    },
    defaultVariants: { size: 'md' },
  },
);

/**
 * Type SwitchSize
 * @typedef SwitchSize
 *
 * @description
 * Non-null size options inferred from the switch variant configuration.
 */
export type SwitchSize = NonNullable<VariantProps<typeof switchVariants>['size']>;
