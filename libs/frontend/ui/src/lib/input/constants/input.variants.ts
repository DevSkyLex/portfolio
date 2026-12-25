import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Constant inputVariants
 * @readonly
 *
 * @description
 * Defines the shared input control surface, with size, multiline and native-select variants.
 * An invalid field keeps its danger border under the pointer and the focus, whose ring turns danger too:
 * a refused save focuses the first invalid field, which must look like the others. The border already
 * being red, the ring alone shows the focus and takes the 3:1 of WCAG 1.4.11 on both themes.
 *
 * On a touch screen every size is at least 40 px high with a 16 px text (Safari zooms into a field with
 * a smaller one). Those classes carry the `pointer-coarse:` variant, so they win over the text size or
 * the height a caller passes for the mouse (`text-[0.875rem]`, `h-8`), which `cn` does not weigh against them.
 *
 * A text longer than its one-line field, the placeholder included, ends in an ellipsis until the reader edits it.
 *
 * A multi-line field grows with its text, from its `rows` (at least `--field-min-height`, 80 px by
 * default) to 60 % of the screen, then scrolls; its handle still sets a height by hand, up to the same
 * limit. `field-sizing: content` ignores the `rows`: the directives hand them over as `--field-rows`. A
 * browser without it keeps the height of the rows and scrolls, without a maximum.
 */
export const inputVariants = cva(
  [
    'w-full rounded-md border border-border-field bg-surface-field text-ellipsis text-fg placeholder:text-fg-faint',
    'transition-[border-color] duration-(--dur-pop) ease-orbit hover:border-border-hover',
    'outline-2 outline-offset-0 outline-transparent focus:border-accent/80 focus:outline-accent/12',
    'aria-invalid:border-danger aria-invalid:focus:border-danger aria-invalid:focus:outline-danger/65',
    'disabled:cursor-not-allowed disabled:opacity-50',
  ],
  {
    variants: {
      size: {
        sm: 'h-9 px-3 text-sm pointer-coarse:text-base/6',
        md: 'h-10 px-3 text-[0.9375rem]/6 pointer-coarse:text-base/6',
        lg: 'h-11 px-3.5 text-base/6',
      },
      multiline: {
        true: [
          'h-auto resize-y py-2',
          'field-sizing-content min-h-[max(var(--field-min-height,--spacing(20)),calc(var(--field-rows,2)*1lh+1rem+2px))]',
          'supports-[field-sizing:content]:max-h-[60svh]',
        ],
        false: '',
      },
      /** Native select: arrow drawn by the parent component, on the right. */
      select: { true: 'cursor-pointer appearance-none pr-10', false: '' },
    },
    compoundVariants: [
      { size: 'sm', multiline: false, class: 'pointer-coarse:h-10' },
      // The rows of the element set its height, on the 22 px line of the small text. A caller that passes
      // a text size passes its line too (`text-[0.875rem]/5.5`): the merge drops this one.
      { size: 'sm', multiline: true, class: 'leading-5.5' },
    ],
    defaultVariants: { size: 'md', multiline: false, select: false },
  },
);

/**
 * Type InputSize
 * @type InputSize
 *
 * @description
 * Non-null size variants accepted by the shared input control.
 */
export type InputSize = NonNullable<VariantProps<typeof inputVariants>['size']>;
