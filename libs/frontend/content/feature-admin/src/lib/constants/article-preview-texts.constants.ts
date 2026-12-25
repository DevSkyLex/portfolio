import type { BilingualText } from '@vfortin/content-web-data-access/admin';

/**
 * Constant ARTICLE_PREVIEW_TEXTS
 *
 * @description
 * Words that the site writes around an article, in both languages: the preview speaks the language of the article it
 * shows, whatever the one of the administration. `article-preview-texts.constants.spec.ts` compares them with the
 * catalogue of the site.
 */
export const ARTICLE_PREVIEW_TEXTS = {
  category: { fr: 'Catégorie', en: 'Category' },
  client: { fr: 'Client', en: 'Client' },
  contents: { fr: 'Sommaire', en: 'Contents' },
  period: { fr: 'Période', en: 'Period' },
  place: { fr: 'Support', en: 'Platforms' },
  role: { fr: 'Rôle', en: 'Role' },
  techs: { fr: 'Technologies', en: 'Technologies' },
  visit: { fr: 'Voir le site', en: 'Visit the site' },
} as const satisfies Readonly<Record<string, Readonly<BilingualText>>>;
