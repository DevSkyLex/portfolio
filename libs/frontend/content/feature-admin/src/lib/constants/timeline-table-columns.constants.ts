import type { AdminTimelineEntry } from '@vfortin/content-web-data-access/admin';
import type { DataTableColumn } from '@vfortin/ui';

/**
 * Constant TIMELINE_TABLE_COLUMNS
 *
 * @description
 * Columns of the experience and education tables, sortable and resizable like the project table:
 * the title fills the room left (down to 160 px), the others start at their `width` within their
 * bounds. Under 640 px only the title, which then holds the period, and the actions are left, in rows
 * of 72 px, which hold the logo of an entry. The period sorts chronologically (start month, then end month, ongoing last), the place and
 * the title by their French text; the headers follow the admin's language. The state, place and
 * technologies are also the table's facets (`timelineTableFacets`).
 *
 * @type {readonly DataTableColumn<AdminTimelineEntry>[]}
 */
export const TIMELINE_TABLE_COLUMNS: readonly DataTableColumn<AdminTimelineEntry>[] = [
  {
    id: 'intitule',
    header: $localize`:@@admin.timeline.column.title:Intitulé`,
    sortable: true,
    hideable: false,
    sortValue: (entry: AdminTimelineEntry): string => entry.title.fr,
    class: '[td&]:h-18 @max-[640px]:pe-1',
    minWidth: 160,
  },
  {
    id: 'periode',
    header: $localize`:@@admin.timeline.column.period:Période`,
    sortable: true,
    // Months as one number; an ongoing entry ends after every dated one.
    sortValue: (entry: AdminTimelineEntry): number =>
      (entry.start.year * 12 + entry.start.month) * 100_000 +
      (entry.end ? entry.end.year * 12 + entry.end.month : 99_999),
    class: '@max-[640px]:hidden',
    width: 184,
    minWidth: 96,
    maxWidth: 320,
  },
  {
    id: 'lieu',
    header: $localize`:@@admin.timeline.column.place:Lieu`,
    sortable: true,
    sortValue: (entry: AdminTimelineEntry): string => entry.place.fr,
    class: '@max-[760px]:hidden',
    width: 176,
    minWidth: 64,
    maxWidth: 360,
  },
  {
    id: 'technos',
    header: $localize`:@@admin.timeline.column.techs:Technos`,
    class: '@max-[1200px]:hidden',
    width: 224,
    minWidth: 144,
    maxWidth: 400,
  },
  {
    id: 'actions',
    header: $localize`:@@admin.timeline.column.actions:Actions`,
    headerHidden: true,
    hideable: false,
    resizable: false,
    align: 'end',
    class: 'ps-0 last:pe-5 @max-[640px]:last:pe-2',
    width: 64,
  },
];
