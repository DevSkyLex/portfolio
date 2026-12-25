/**
 * Constant DASHBOARD_TILE
 *
 * @description
 * Classes of a report of the « Tableau de bord », each one on a tile (`uiTile`, D59): its `tile`, its `title`, the
 * `note` said where it has nothing to show, and its `table`, without a frame of its own: the rows reach the sides of the
 * tile, their text stays on the edge of the title, and they are 52 px high.
 */
export const DASHBOARD_TILE = {
  tile: 'flex min-w-0 flex-col gap-5 p-7 @max-[640px]:p-5',
  title: 'font-display text-lg/6 text-fg',
  note: 'max-w-[72ch] text-sm/6 text-pretty text-fg-muted',
  table: [
    '-mx-7 -mb-3 @max-[640px]:-mx-5 @max-[640px]:-mb-2',
    '[&_tr>:first-child]:ps-7 [&_tr>:last-child]:pe-7 @max-[640px]:[&_tr>:first-child]:ps-5 @max-[640px]:[&_tr>:last-child]:pe-5',
    '[&_[data-slot=data-table-toolbar]]:px-7 [&_[data-slot=data-table-toolbar]]:pb-4 @max-[640px]:[&_[data-slot=data-table-toolbar]]:px-5',
    '[&_[data-slot=data-table-filters]]:px-7 @max-[640px]:[&_[data-slot=data-table-filters]]:px-5 [&_[data-slot=data-table-pagination]]:px-1',
    '[&_tbody_td]:h-13 [&_tr:last-child>td]:border-b-0 [&_[data-slot=data-table-empty]]:border-b-0 [&_[data-slot=data-table-empty]]:px-7 @max-[640px]:[&_[data-slot=data-table-empty]]:px-5',
  ].join(' '),
} satisfies Readonly<Record<string, string>>;
