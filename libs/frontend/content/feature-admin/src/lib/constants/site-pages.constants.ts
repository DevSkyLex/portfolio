import type { SitePage } from '@internal/content-web-feature-admin/lib/models/site-page/site-page.interface';

/**
 * Constant SITE_PAGES
 *
 * @description
 * Pages of the site whose search title and description the owner may write, with their address. An
 * article holds its own in its editor.
 *
 * @type {readonly SitePage[]}
 */
export const SITE_PAGES: readonly SitePage[] = [
  { key: 'home', name: $localize`:@@admin.site.page.home:Accueil`, path: '' },
  { key: 'articles', name: $localize`:@@admin.site.page.articles:Articles`, path: '/articles' },
  { key: 'faq', name: $localize`:@@admin.site.page.faq:Questions fréquentes`, path: '/faq' },
  {
    key: 'notice',
    name: $localize`:@@admin.site.page.notice:Mentions légales`,
    path: '/legal-notice',
  },
  {
    key: 'privacy',
    name: $localize`:@@admin.site.page.privacy:Politique de confidentialité`,
    path: '/privacy',
  },
];
