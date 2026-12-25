import { cva } from 'class-variance-authority';

/**
 * Constant textareaVariants
 *
 * @description
 * Text-area spacing of each size on top of the multiline `inputVariants`: the least height
 * (`--field-min-height`: 80, 120 or 144 px, whatever the `rows`), the padding and the line.
 */
export const textareaVariants = cva('', {
  variants: {
    size: {
      sm: 'px-3 py-2 leading-5.5',
      md: 'px-3 py-2 leading-6 [--field-min-height:--spacing(30)]',
      lg: 'px-3.5 py-2.5 leading-6 [--field-min-height:--spacing(36)]',
    },
  },
  defaultVariants: { size: 'md' },
});
