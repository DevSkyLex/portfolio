import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Constant toasterVariants
 *
 * @description
 * Defines the fixed viewport positions and stack direction for the toast region. The region is a
 * popover: `inset-auto`, `overflow-visible` and `bg-transparent` undo what the browser gives to one.
 * `--toast-lift` raises the toasts above a bar that the page keeps at its foot.
 */
export const toasterVariants = cva(
  'pointer-events-none fixed inset-auto z-1100 flex w-[calc(100vw-2rem)] max-w-sm gap-2 overflow-visible bg-transparent',
  {
    variants: {
      position: {
        'top-left': 'top-4 left-4 flex-col-reverse sm:top-6 sm:left-6',
        'top-center': 'top-4 left-1/2 -translate-x-1/2 flex-col-reverse sm:top-6',
        'top-right': 'top-4 right-4 flex-col-reverse sm:top-6 sm:right-6',
        'bottom-left':
          'bottom-[calc(1rem+var(--toast-lift,0rem))] left-4 flex-col sm:bottom-[calc(1.5rem+var(--toast-lift,0rem))] sm:left-6',
        'bottom-center':
          'bottom-[calc(1rem+var(--toast-lift,0rem))] left-1/2 -translate-x-1/2 flex-col sm:bottom-[calc(1.5rem+var(--toast-lift,0rem))]',
        'bottom-right':
          'right-4 bottom-[calc(1rem+var(--toast-lift,0rem))] flex-col sm:right-6 sm:bottom-[calc(1.5rem+var(--toast-lift,0rem))]',
      },
    },
    defaultVariants: { position: 'bottom-right' },
  },
);

/**
 * Type ToasterPosition
 * @type ToasterPosition
 *
 * @description
 * Supported corner and center positions for the toast region.
 *
 * @type {NonNullable<VariantProps<typeof toasterVariants>['position']>}
 */
export type ToasterPosition = NonNullable<VariantProps<typeof toasterVariants>['position']>;
