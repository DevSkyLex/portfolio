/**
 * Constant SETTINGS_SECTION
 *
 * @description
 * Classes of a settings form: `layout` stacks the sections, each one a tile (`uiTile`, on the element that takes
 * `section`) 20 px from the next (D59); from 56 rem of width a tile puts its `header` (`title`, `description`) in a 17 rem
 * column on the left and its `fields` on the right, and stacks them below. `notice` is the tile of an alert above the
 * sections, `alert` the alert inside a tile: the tile is its ground, so it draws no box of its own.
 */
export const SETTINGS_SECTION = {
  layout: '@container/settings flex min-w-0 flex-col gap-5',
  section:
    'grid grid-cols-1 gap-x-12 gap-y-7 p-7 @max-[640px]:p-5 @4xl/settings:grid-cols-[17rem_minmax(0,1fr)]',
  header: 'flex min-w-0 flex-col gap-2',
  title: 'font-display text-d3 text-balance text-fg',
  description: 'text-[0.9375rem]/6 text-pretty text-fg-muted',
  fields: 'flex min-w-0 flex-col gap-6',
  notice: 'px-7 py-6 @max-[640px]:p-5',
  alert: 'rounded-none border-0 bg-transparent p-0',
} as const satisfies Readonly<Record<string, string>>;
