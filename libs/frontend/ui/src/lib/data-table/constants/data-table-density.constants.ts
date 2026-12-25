import type { DataTableDensity } from '@internal/ui/lib/data-table/models/data-table/data-table-density.type';

/**
 * Constant dataTableDensityClasses
 *
 * @description
 * Header, cell and text classes of each density: `compact` is the admin table (44 px heading, 52 px rows,
 * 14 px text), whose lists raise their rows from their title column, `comfortable` the catalogue default.
 *
 * @type {Readonly<Record<DataTableDensity, { readonly table: string; readonly header: string; readonly cell: string }>>}
 */
export const dataTableDensityClasses: Readonly<
  Record<
    DataTableDensity,
    { readonly table: string; readonly header: string; readonly cell: string }
  >
> = {
  compact: {
    table: 'text-sm/5',
    header: 'h-11 px-3 text-[0.8125rem]/5 font-medium text-fg-muted',
    cell: 'h-13 px-3 py-2',
  },
  comfortable: {
    table: 'text-data',
    header: 'h-11 px-3 text-[0.8125rem]/5 font-medium text-fg-muted',
    cell: 'px-3 py-3',
  },
};
