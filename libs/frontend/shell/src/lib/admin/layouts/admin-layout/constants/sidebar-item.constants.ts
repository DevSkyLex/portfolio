/**
 * Constant SIDEBAR_ITEM
 *
 * @description
 * Classes of a sidebar entry: 36 px rows in 14 px type, 40 px on touch. Its icon stands in the middle of the
 * 28 px of a key (`mx-1.5` on 16 px), so that the key of the current section fits under it (D36 revision).
 *
 * @type {string}
 */
export const SIDEBAR_ITEM =
  'flex h-9 min-w-8 pointer-coarse:h-10 items-center gap-2 rounded-md px-0.5 text-sm/5 font-medium text-fg-muted outline-2 outline-offset-0 outline-transparent transition-colors duration-(--dur-pop) ease-orbit motion-reduce:transition-none hover:bg-surface-hover hover:text-fg focus-visible:outline-accent/55' as const;

/**
 * Constant SIDEBAR_ACTION
 *
 * @description
 * Classes added to the footer's theme, language and logout entries: centred icon buttons in the
 * sidebar, 40 px wide on touch except in the 56 px rail, which has room for 32; 40 px labelled entries in
 * the unfolded menu below 1024 px.
 *
 * @type {string}
 */
export const SIDEBAR_ACTION =
  'shrink-0 cursor-pointer justify-center whitespace-nowrap pointer-coarse:min-w-10 pointer-coarse:group-data-collapsed/sidebar:min-w-8 @max-[1024px]:h-10' as const;

/**
 * Constant SIDEBAR_ACTION_LABEL
 *
 * @description
 * Classes of a footer action's label: read by assistive technology only in the sidebar and on a
 * window under 360 px, too narrow for the three labels on one row.
 *
 * @type {string}
 */
export const SIDEBAR_ACTION_LABEL = '@max-[360px]:sr-only @min-[1024px]:sr-only' as const;
