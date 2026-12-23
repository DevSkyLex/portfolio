/**
 * Constant SETTINGS_SECTION
 *
 * @description
 * Classes of a settings form: `layout` wraps the sections, which one hairline and 32 px on each side
 * of it separate; from 48 rem of width a `section` puts its `header` (`title`, `description`) in a
 * 14.5 rem column on the left and its `fields` on the right, and stacks them below. The identity
 * feature copies the same values, since contexts do not import each other.
 */
export const SETTINGS_SECTION = {
  layout: '@container/settings flex min-w-0 flex-col divide-y divide-border',
  section:
    'grid grid-cols-1 gap-x-10 gap-y-6 py-8 first:pt-0 last:pb-0 @3xl/settings:grid-cols-[14.5rem_minmax(0,1fr)]',
  header: 'flex min-w-0 flex-col gap-1',
  title: 'text-[14px]/5 font-semibold text-fg',
  description: 'text-[13px]/5 text-fg-muted',
  fields: 'flex min-w-0 flex-col gap-6',
} as const satisfies Readonly<Record<string, string>>;
