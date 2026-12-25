/**
 * Constant MAIL_ROWS
 *
 * @description
 * Classes of a list of `contact-mail-row` in a settings section: hairlines between its items, the first and last
 * texts level with the edges of the section.
 */
export const MAIL_ROWS = {
  list: '-my-4 flex min-w-0 flex-col divide-y divide-border',
  item: 'py-1',
} as const satisfies Readonly<Record<string, string>>;
