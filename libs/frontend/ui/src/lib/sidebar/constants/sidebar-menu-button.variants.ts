import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Constant sidebarMenuButtonVariants
 *
 * @description
 * Defines menu-button typography, selected and disabled states, and icon-collapse sizing: 32 px rows
 * in 14 px type, 40 px under a coarse pointer. The current entry is told by its ground and its weight, and by a border
 * where the system chooses the colours. `outline` draws a field-like entry, such as the one that
 * opens a search.
 */
export const sidebarMenuButtonVariants = cva(
  [
    'peer/menu-button flex w-full min-w-0 cursor-pointer items-center gap-2.5 overflow-hidden rounded-sm border border-transparent px-2 text-left text-sm/5 font-medium text-fg-muted',
    'transition-[background-color,color,border-color] duration-(--dur-pop) ease-orbit motion-reduce:transition-none',
    'hover:bg-surface-hover hover:text-fg aria-expanded:bg-surface-hover aria-expanded:text-fg data-active:bg-surface-selected data-active:font-semibold data-active:text-fg',
    'outline-2 outline-offset-0 outline-transparent focus-visible:outline-accent/55',
    'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
    'group-has-data-[slot=sidebar-menu-badge]/menu-item:pr-9',
    'group-data-[collapsible=icon]/sidebar:size-8! group-data-[collapsible=icon]/sidebar:justify-center group-data-[collapsible=icon]/sidebar:p-0! group-data-[collapsible=icon]/sidebar:[&>:not(ng-icon,[data-slot=sidebar-menu-icon])]:sr-only',
    '[&>ng-icon]:shrink-0 [&>span]:truncate',
  ],
  {
    variants: {
      variant: {
        default: 'forced-colors:border-[Canvas] forced-colors:data-active:border-[Highlight]',
        outline:
          'border-border-field bg-surface-field hover:border-border-hover hover:bg-surface-field',
      },
      size: {
        sm: 'h-7 text-[13px]/5',
        md: 'h-8 pointer-coarse:h-10',
        lg: 'h-10 rounded-md',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  },
);

/**
 * Type SidebarMenuButtonVariant
 * @type SidebarMenuButtonVariant
 *
 * @description
 * Supported surfaces of a sidebar menu button.
 *
 * @type {NonNullable<VariantProps<typeof sidebarMenuButtonVariants>['variant']>}
 */
export type SidebarMenuButtonVariant = NonNullable<
  VariantProps<typeof sidebarMenuButtonVariants>['variant']
>;

/**
 * Type SidebarMenuButtonSize
 * @type SidebarMenuButtonSize
 *
 * @description
 * Supported heights and text sizing for sidebar menu buttons.
 *
 * @type {NonNullable<VariantProps<typeof sidebarMenuButtonVariants>['size']>}
 */
export type SidebarMenuButtonSize = NonNullable<
  VariantProps<typeof sidebarMenuButtonVariants>['size']
>;
