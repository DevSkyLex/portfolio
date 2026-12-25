import type { SiteCopyField } from '@internal/content-web-feature-admin/lib/models/site-copy-field/site-copy-field.interface';

/**
 * Constant SITE_COPY_FIELDS
 *
 * @description
 * Replaceable texts of the « Site » form by section, in the order the reader of the site meets them. The
 * end of a current experience (`timeline.today`) stands in the row of its section and the search texts
 * (`seo.*`) in the row of their page.
 *
 * @type {Readonly<Record<'hero' | 'contact' | 'pages', readonly SiteCopyField[]>>}
 */
export const SITE_COPY_FIELDS: Readonly<
  Record<'hero' | 'contact' | 'pages', readonly SiteCopyField[]>
> = {
  hero: [
    {
      key: 'hero.titleFirst',
      label: $localize`:@@admin.site.hero.titleFirst:Titre, première ligne`,
      hint: null,
      multiline: false,
    },
    {
      key: 'hero.titleSecond',
      label: $localize`:@@admin.site.hero.titleSecond:Titre, seconde ligne`,
      hint: null,
      multiline: false,
    },
    {
      key: 'hero.hello',
      label: $localize`:@@admin.site.hero.hello:Salutation`,
      hint: null,
      multiline: false,
    },
    {
      key: 'hero.subtitle',
      label: $localize`:@@admin.site.hero.subtitle:Présentation`,
      hint: null,
      multiline: true,
    },
    {
      key: 'hero.projects',
      label: $localize`:@@admin.site.hero.projects:Bouton des projets`,
      hint: null,
      multiline: false,
    },
    {
      key: 'hero.contact',
      label: $localize`:@@admin.site.hero.contact:Bouton de contact`,
      hint: $localize`:@@admin.site.hero.contactHint:Sert aussi au bouton en haut de chaque page.`,
      multiline: false,
    },
  ],
  contact: [
    {
      key: 'contact.subjectJob',
      label: $localize`:@@admin.site.contact.subjectJob:Premier sujet`,
      hint: null,
      multiline: false,
    },
    {
      key: 'contact.subjectProject',
      label: $localize`:@@admin.site.contact.subjectProject:Deuxième sujet`,
      hint: null,
      multiline: false,
    },
    {
      key: 'contact.subjectOther',
      label: $localize`:@@admin.site.contact.subjectOther:Troisième sujet`,
      hint: null,
      multiline: false,
    },
    {
      key: 'contact.send',
      label: $localize`:@@admin.site.contact.send:Bouton d’envoi`,
      hint: null,
      multiline: false,
    },
    {
      key: 'contact.sentTitle',
      label: $localize`:@@admin.site.contact.sentTitle:Titre après l’envoi`,
      hint: null,
      multiline: false,
    },
  ],
  pages: [
    {
      key: 'articles.title',
      label: $localize`:@@admin.site.pages.articles:Titre de la page des articles`,
      hint: $localize`:@@admin.site.pages.articlesHint:Le menu garde «\u00a0Articles\u00a0».`,
      multiline: false,
    },
    {
      key: 'notFound.title',
      label: $localize`:@@admin.site.pages.notFoundTitle:Titre de la page 404`,
      hint: null,
      multiline: false,
    },
    {
      key: 'notFound.text',
      label: $localize`:@@admin.site.pages.notFoundText:Texte de la page 404`,
      hint: null,
      multiline: true,
    },
    {
      key: 'maintenance.title',
      label: $localize`:@@admin.site.pages.maintenance:Titre de l’écran de maintenance`,
      hint: null,
      multiline: false,
    },
  ],
};
