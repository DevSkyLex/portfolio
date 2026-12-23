import { PageHeaderBackComponent } from '@internal/ui/lib/page-header/components/page-header-back/page-header-back.component';
import {
  PageHeaderActionsDirective,
  PageHeaderMetaDirective,
  PageHeaderTitleDirective,
} from '@internal/ui/lib/page-header/directives/page-header-parts/page-header-parts.directive';
import { PageHeaderTabsDirective } from '@internal/ui/lib/page-header/directives/page-header-tabs/page-header-tabs.directive';
import { PageHeaderComponent } from '@internal/ui/lib/page-header/page-header.component';

/**
 * Constant PAGE_HEADER_IMPORTS
 *
 * @description
 * The page header and its slots for consumer component imports.
 *
 * @type {readonly [typeof PageHeaderComponent, typeof PageHeaderBackComponent, typeof PageHeaderTitleDirective, typeof PageHeaderMetaDirective, typeof PageHeaderActionsDirective, typeof PageHeaderTabsDirective]}
 */
export const PAGE_HEADER_IMPORTS = [
  PageHeaderComponent,
  PageHeaderBackComponent,
  PageHeaderTitleDirective,
  PageHeaderMetaDirective,
  PageHeaderActionsDirective,
  PageHeaderTabsDirective,
] as const;
