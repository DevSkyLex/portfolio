/**
 * Constant SIDEBAR_ITEM
 *
 * @description
 * Classes of a sidebar entry: 32 px rows in 13 px type, as in a product tool (D36), 40 px on touch. An
 * entry whose label is hidden keeps at least a 32 px square around its icon.
 *
 * @type {string}
 */
export const SIDEBAR_ITEM =
  'flex h-8 min-w-8 pointer-coarse:h-10 items-center gap-2.5 rounded-sm px-2 text-[13px] font-medium text-fg-muted outline-2 outline-offset-0 outline-transparent transition-colors duration-(--dur-pop) ease-orbit motion-reduce:transition-none hover:bg-surface-hover hover:text-fg focus-visible:outline-accent/55' as const;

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
