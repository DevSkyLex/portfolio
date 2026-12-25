/**
 * Constant OWNER_TITLE
 *
 * @description
 * Classes of a section title of the owner (D61), alone in its column. It shrinks where the column has no room for
 * « professionnellement » (9 em, and up to 9.4 on Linux, which rounds the width of each letter); a longer word is cut,
 * with a hyphen where the reader made the letters larger or wider (D60). The introduction under the title takes none.
 */
export const OWNER_TITLE: string =
  '@container block w-full wrap-break-word [--title:var(--text-d1)] @max-[48rem]:[--title:var(--text-d1-sm)] [&>h2]:text-[length:min(var(--title),max(1.75rem,100cqw/9.4))]/[1.2] in-[[data-text],[data-spacing],[data-font]]:[&>h2]:hyphens-auto';

/** The same on the line of a button, that a short title shares on a phone too: it measures the page, not its column. */
export const OWNER_TITLE_ASIDE: string =
  'min-w-0 wrap-break-word @max-[48rem]:[&>h2]:text-[length:min(var(--text-d1-sm),max(1.75rem,(100cqw-48px)/9.4))]/[1.2] in-[[data-text],[data-spacing],[data-font]]:[&>h2]:hyphens-auto';
