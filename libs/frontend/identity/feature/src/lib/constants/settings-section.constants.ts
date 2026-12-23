/**
 * Constant SETTINGS_SECTION
 *
 * @description
 * Classes of a settings page: `layout` wraps the sections, which one hairline and 32 px on each side
 * of it separate; from 48 rem of width a `section` puts its `header` (`title`, `description`) in a
 * 14.5 rem column on the left and its settings on the right, and stacks them below. The same values as
 * the settings forms of the content administration, copied since contexts do not import each other.
 */
export const SETTINGS_SECTION = {
  layout: '@container/settings flex min-w-0 flex-col divide-y divide-border',
  section:
    'grid grid-cols-1 gap-x-10 gap-y-6 py-8 first:pt-0 last:pb-0 @3xl/settings:grid-cols-[14.5rem_minmax(0,1fr)]',
  header: 'flex min-w-0 flex-col gap-1',
  title: 'text-[14px]/5 font-semibold text-fg',
  description: 'text-[13px]/5 text-fg-muted',
} as const satisfies Readonly<Record<string, string>>;

/**
 * Constant SETTING_ROW
 *
 * @description
 * Classes of the settings of a section: `list` separates its `row`s by hairlines, the first and last
 * ones on the lines of the section; a row holds a `text` block (`title`, then `status` lines) and one
 * action at its end, centred on the text and wrapped under it when the row is too narrow for both.
 */
export const SETTING_ROW = {
  list: 'flex min-w-0 flex-col divide-y divide-border',
  row: 'flex flex-wrap items-center gap-x-4 gap-y-3 py-5 first:pt-0 last:pb-0',
  text: 'flex min-w-0 flex-[1_1_12rem] flex-col gap-0.5',
  title: 'text-[13px]/5 font-medium text-fg',
  status: 'text-[13px]/5 text-fg-muted',
} as const satisfies Readonly<Record<string, string>>;
