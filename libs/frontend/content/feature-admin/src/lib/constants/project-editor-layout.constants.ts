import type { ResizableLayout } from '@vfortin/ui';

/**
 * Constant PROJECT_EDITOR_NARROW_QUERY
 *
 * @description
 * Media query below which the project editor moves its properties into a right sheet, matching the
 * editor's `@max-[1180px]` container variants (the administration layout spans the viewport).
 *
 * @type {string}
 */
export const PROJECT_EDITOR_NARROW_QUERY = '(max-width: 1179.98px)' as const;

/**
 * Constant PROJECT_EDITOR_LAYOUT
 *
 * @description
 * Resizable split of the project form and the properties panel, remembered per viewer. The panel
 * stays between 300 and 480 px whatever the window, so that its fields keep a usable width; the form
 * keeps at least 40 % of the page. 26.5 % stays close to the 352 px default at 1440 px; bound to
 * `defaultSize` as `'<n>px'` from `readPixels`, the panel opens at 352 px on every window and keeps
 * its width when the window changes (`pixels`). A stored percentage layout is clamped to the bounds.
 */
export const PROJECT_EDITOR_LAYOUT = {
  key: 'portfolio.admin.layout.project-editor',
  sizes: [73.5, 26.5],
  limits: [
    { min: 40, max: 90 },
    { min: '300px', max: '480px' },
  ],
  pixels: { index: 1, default: 352 },
} as const satisfies ResizableLayout;

/**
 * Constant PROJECT_EDITOR_TILE
 *
 * @description
 * Classes of the tiles of the project editor (`uiTile`, D59), 20 px apart in the form and in its properties: a `section` of
 * the form with its `header` (`title`, the target of the section links, and `description`), and a `panel` of the
 * properties, narrower, with its `panelTitle` and `panelNote`.
 */
export const PROJECT_EDITOR_TILE = {
  section: 'flex min-w-0 flex-col gap-7 p-7 @max-[640px]:p-5',
  header: 'flex min-w-0 flex-col gap-2',
  title: 'scroll-mt-32 font-display text-d3 text-fg outline-none',
  description: 'max-w-[68ch] text-[0.9375rem]/6 text-pretty text-fg-muted',
  panel: 'flex min-w-0 flex-col gap-5 p-5',
  panelTitle: 'font-display text-lg/6 text-fg',
  panelNote: 'text-sm/6 text-pretty text-fg-muted',
} as const satisfies Readonly<Record<string, string>>;
