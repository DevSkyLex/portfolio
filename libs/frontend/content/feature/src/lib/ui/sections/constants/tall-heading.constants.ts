/**
 * Constant TALL_HEADING
 *
 * @description
 * Classes of the row of a title and of the button on its right, once the owner wrote the title or its introduction (D61):
 * these may take several lines, and the button stays on the first line of the title.
 */
export const TALL_HEADING: { readonly row: string; readonly aside: string } = {
  row: '@min-[48rem]:flex-nowrap @min-[48rem]:items-start',
  aside:
    '@min-[48rem]:flex @min-[48rem]:h-(--text-d1--line-height) @min-[48rem]:shrink-0 @min-[48rem]:items-center',
};
