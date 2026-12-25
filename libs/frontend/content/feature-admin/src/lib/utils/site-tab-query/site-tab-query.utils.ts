import type { SiteTab } from '@internal/content-web-feature-admin/lib/models/site-tab/site-tab.type';

/**
 * Constant SITE_TABS
 *
 * @description
 * Tabs of the « Site » page in display order; the first one opens without a query parameter.
 *
 * @type {readonly SiteTab[]}
 */
export const SITE_TABS: readonly SiteTab[] = ['home', 'texts', 'seo', 'cv'];

/**
 * Function siteTabParam
 *
 * @description
 * Value of `?tab=` for a tab: none for the first one, so that the plain address opens it.
 *
 * @param {SiteTab} tab - Tab shown.
 * @returns {string | null} Parameter value, or `null` to drop the parameter.
 */
export function siteTabParam(tab: SiteTab): string | null {
  return tab === SITE_TABS[0] ? null : tab;
}

/**
 * Function siteTabFromParam
 *
 * @description
 * Tab named by `?tab=`; a missing or unknown value opens the first one.
 *
 * @param {string | null} value - Parameter value.
 * @returns {SiteTab} Tab to show.
 */
export function siteTabFromParam(value: string | null): SiteTab {
  return SITE_TABS.find((tab: SiteTab): boolean => tab === value) ?? 'home';
}
