import type { AdminProject } from '@vfortin/content-web-data-access/admin';
import type { DataTableColumn } from '@vfortin/ui';
import { localizedArticleCategory } from '@internal/content-web-feature-admin/lib/utils/article-tags/article-tags.utils';

/**
 * Constant PROJECT_TABLE_COLUMNS
 *
 * @description
 * Columns of the project table (D36): their cells are templates of the project list dataview. The
 * sortable ids (`titre`, `statut`, `version`) are the `tri` values of the list URL. Secondary columns
 * hide on a narrow page, so that the table fits more often than it scrolls sideways: under 640 px only
 * the title cell, which then holds the status, and the actions are left. The slug and the version start
 * hidden, being of secondary interest, and so do « Mis en avant » and « Complétude », their marks being
 * in the title and status cells: the column menu shows them. The table's columns are
 * resizable, so it takes the fixed layout: every column but the title is fixed at its `width` (the room
 * its heading and widest cell need) within its bounds, and the title, without one, fills the room left
 * down to 180 px, its cell truncating through its own `w-0 min-w-full` wrapper; its body cells make the
 * rows 72 px high, for the cover of the article. The actions keep 64 px: the menu button, 40 px on a touch
 * screen, whose icon stands on the padding of the tile.
 *
 * @type {readonly DataTableColumn<AdminProject>[]}
 */
export const PROJECT_TABLE_COLUMNS: readonly DataTableColumn<AdminProject>[] = [
  {
    id: 'titre',
    header: $localize`:@@admin.projects.heading.project:Article`,
    sortable: true,
    hideable: false,
    sortValue: (project: AdminProject): string => project.title.fr,
    class: '[td&]:h-18 @max-[640px]:pe-1',
    minWidth: 180,
  },
  {
    id: 'categorie',
    header: $localize`:@@admin.projects.heading.category:Catégorie`,
    sortable: true,
    sortValue: (project: AdminProject): string =>
      localizedArticleCategory(project, 'fr')?.label ?? '',
    class: '@max-[760px]:hidden',
    width: 144,
    minWidth: 64,
    maxWidth: 280,
  },
  {
    id: 'slug',
    header: $localize`:@@admin.projects.heading.slug:Slug`,
    sortable: true,
    sortValue: (project: AdminProject): string => project.slug,
    hiddenByDefault: true,
    class: '@max-[760px]:hidden',
    width: 160,
    minWidth: 64,
    maxWidth: 320,
  },
  {
    id: 'statut',
    header: $localize`:@@admin.projects.heading.status:Statut`,
    sortable: true,
    sortValue: (project: AdminProject): string => project.status,
    class: '@max-[640px]:hidden',
    width: 112,
    minWidth: 104,
    maxWidth: 240,
  },
  {
    id: 'accueil',
    header: $localize`:@@admin.projects.heading.featured:Mis en avant`,
    hiddenByDefault: true,
    class: '@max-[760px]:hidden',
    width: 136,
    minWidth: 56,
    maxWidth: 200,
  },
  {
    id: 'completude',
    header: $localize`:@@admin.projects.heading.completeness:Complétude`,
    hiddenByDefault: true,
    class: '@max-[640px]:hidden',
    width: 144,
    minWidth: 64,
    maxWidth: 280,
  },
  {
    id: 'technos',
    header: $localize`:@@admin.projects.heading.tags:Tags`,
    class: '@max-[1200px]:hidden',
    width: 224,
    minWidth: 144,
    maxWidth: 480,
  },
  {
    id: 'version',
    header: $localize`:@@admin.projects.heading.version:Version`,
    sortable: true,
    sortValue: (project: AdminProject): number => project.version,
    hiddenByDefault: true,
    class: '@max-[760px]:hidden',
    width: 112,
    minWidth: 48,
    maxWidth: 160,
  },
  {
    id: 'actions',
    header: $localize`:@@admin.projects.heading.actions:Actions`,
    headerHidden: true,
    hideable: false,
    resizable: false,
    align: 'end',
    class: 'ps-0 last:pe-5 @max-[640px]:last:pe-2',
    width: 64,
  },
];
