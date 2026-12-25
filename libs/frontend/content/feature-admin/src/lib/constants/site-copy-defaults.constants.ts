import type { BilingualText, SiteCopyKey } from '@vfortin/content-web-data-access/admin';

/**
 * Constant SITE_COPY_DEFAULTS
 *
 * @description
 * Every replaceable text of the site as it reads until the owner writes another one, in both languages:
 * the « Site » form shows it in the empty field. The titles of the search results are the ones the pages
 * really serve. `site-copy-defaults.constants.spec.ts` compares each entry with the catalogue of the site.
 *
 * @type {Readonly<Record<SiteCopyKey, Readonly<BilingualText>>>}
 */
export const SITE_COPY_DEFAULTS: Readonly<Record<SiteCopyKey, Readonly<BilingualText>>> = {
  'hero.titleFirst': { fr: 'Développeur web', en: 'Full-stack web' },
  'hero.titleSecond': { fr: 'fullstack à Blois.', en: 'developer in Blois.' },
  'hero.hello': { fr: 'Hello, moi c’est Valentin.', en: 'Hey, I’m Valentin.' },
  'hero.subtitle': {
    fr: 'Je crée des applications web et mobiles, de l’interface jusqu’à l’API et la base de données.',
    en: 'I build web and mobile applications, from the interface to the API and the database.',
  },
  'hero.projects': { fr: 'Voir les projets', en: 'See the projects' },
  'hero.contact': { fr: 'Me contacter', en: 'Contact me' },
  'timeline.today': { fr: 'Aujourd’hui', en: 'Today' },
  'contact.send': { fr: 'Envoyer le message', en: 'Send the message' },
  'contact.sentTitle': { fr: 'Message envoyé', en: 'Message sent' },
  'contact.subjectJob': { fr: 'Une offre de poste', en: 'A job offer' },
  'contact.subjectProject': { fr: 'Un projet à construire', en: 'A project to build' },
  'contact.subjectOther': { fr: 'Autre chose', en: 'Something else' },
  'articles.title': { fr: 'Articles', en: 'Articles' },
  'notFound.title': { fr: 'Page introuvable', en: 'Page not found' },
  'notFound.text': {
    fr: 'Cette page n’existe pas, ou elle a changé d’adresse. Le reste du site est toujours là.',
    en: 'This page doesn’t exist, or its address has changed. The rest of the site is still here.',
  },
  'maintenance.title': { fr: 'Site en maintenance', en: 'Under maintenance' },
  'seo.home.title': {
    fr: 'Valentin Fortin — Développeur web fullstack',
    en: 'Valentin Fortin — Full-stack web developer',
  },
  'seo.home.description': {
    fr: 'Valentin Fortin, développeur web fullstack à Blois : projets, parcours et compétences, d’Angular à Django.',
    en: 'Valentin Fortin, full-stack web developer in Blois, France: projects, background and skills, from Angular to Django.',
  },
  'seo.articles.title': { fr: 'Articles — Valentin Fortin', en: 'Articles — Valentin Fortin' },
  'seo.articles.description': {
    fr: 'Études de cas et articles de Valentin Fortin, à filtrer par catégorie ou par technologie.',
    en: 'Case studies and articles by Valentin Fortin, to filter by category or by technology.',
  },
  'seo.faq.title': {
    fr: 'Questions fréquentes — Valentin Fortin',
    en: 'Frequently asked questions — Valentin Fortin',
  },
  'seo.faq.description': {
    fr: 'Réponses de Valentin Fortin, développeur web fullstack, aux questions les plus fréquentes sur son travail.',
    en: 'Answers to the most frequent questions about the work of Valentin Fortin, full-stack web developer.',
  },
  'seo.notice.title': {
    fr: 'Mentions légales — Valentin Fortin',
    en: 'Legal notice — Valentin Fortin',
  },
  'seo.notice.description': {
    fr: 'Éditeur, hébergeur et propriété intellectuelle du site de Valentin Fortin.',
    en: 'Publisher, host and intellectual property of Valentin Fortin’s site.',
  },
  'seo.privacy.title': {
    fr: 'Politique de confidentialité — Valentin Fortin',
    en: 'Privacy policy — Valentin Fortin',
  },
  'seo.privacy.description': {
    fr: 'Données collectées sur le site de Valentin Fortin, leur usage, leur durée de conservation et vos droits.',
    en: 'Data collected on Valentin Fortin’s site, what it is used for, how long it is kept, and your rights.',
  },
};
