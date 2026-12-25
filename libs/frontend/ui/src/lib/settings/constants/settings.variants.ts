import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Constant settingsVariants
 *
 * @description
 * Stack of sections apart by a hairline: no box, the ground is the page. `sm` is the density of a side
 * panel.
 */
export const settingsVariants = cva(
  'group/settings @container/settings flex min-w-0 flex-col divide-y divide-border',
  {
    variants: {
      size: {
        md: '[--settings-space:2rem] @max-[640px]:[--settings-space:1.5rem]',
        sm: '[--settings-space:1.25rem]',
      },
    },
    defaultVariants: { size: 'md' },
  },
);

/**
 * Constant settingsSectionVariants
 *
 * @description
 * Layouts of a section. `columns` sets its title and description beside its fields once the stack is
 * 56rem wide; `stacked` keeps them above, for a page that already has a side panel.
 */
export const settingsSectionVariants = cva(
  'grid min-w-0 grid-cols-1 gap-x-12 gap-y-5 py-(--settings-space) first:pt-0 last:pb-0',
  {
    variants: {
      layout: {
        columns: '@4xl/settings:grid-cols-[18rem_minmax(0,1fr)]',
        stacked: '',
      },
    },
    defaultVariants: { layout: 'columns' },
  },
);

/**
 * Type SettingsSize
 * @type SettingsSize
 *
 * @description
 * Supported densities of a stack of sections.
 *
 * @type {NonNullable<VariantProps<typeof settingsVariants>['size']>}
 */
export type SettingsSize = NonNullable<VariantProps<typeof settingsVariants>['size']>;

/**
 * Type SettingsSectionLayout
 * @type SettingsSectionLayout
 *
 * @description
 * Supported layouts of a section.
 *
 * @type {NonNullable<VariantProps<typeof settingsSectionVariants>['layout']>}
 */
export type SettingsSectionLayout = NonNullable<
  VariantProps<typeof settingsSectionVariants>['layout']
>;
