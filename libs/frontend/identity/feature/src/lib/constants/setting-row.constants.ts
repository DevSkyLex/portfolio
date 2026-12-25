/**
 * Constant SETTING_ROW
 *
 * @description
 * Classes of the settings of a section: `list` separates its `row`s by hairlines, the first and last
 * ones on the lines of the section; a row holds a `text` block (its `title`, with the badge of its state
 * in the same `heading`, then `status` lines) and one action at its end, centred on the text and wrapped
 * under it when the row is too narrow for both.
 */
export const SETTING_ROW = {
  list: 'flex min-w-0 flex-col divide-y divide-border',
  row: 'flex flex-wrap items-center gap-x-5 gap-y-4 py-6 first:pt-0 last:pb-0',
  text: 'flex min-w-0 flex-[1_1_12rem] flex-col gap-1',
  heading: 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1',
  title: 'text-[0.9375rem]/6 font-medium text-fg',
  status: 'text-sm/6 text-fg-muted',
} as const satisfies Readonly<Record<string, string>>;
