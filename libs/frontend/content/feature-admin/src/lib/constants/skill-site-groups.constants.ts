import type { SkillGroupDraft } from '@vfortin/content-web-data-access/admin';

/**
 * Constant SKILL_SITE_GROUPS
 *
 * @description
 * Name and usage, in both languages, of the groups that the site draws from the projects while the owner stores none, by
 * the id that `technologyRows` gives them. A build of the site holds one language only: the spec compares these texts
 * with its catalogue (`siteMessage`).
 *
 * @type {Readonly<Record<string, Readonly<Pick<SkillGroupDraft, 'domain' | 'usage'>>>>}
 */
export const SKILL_SITE_GROUPS: Readonly<
  Record<string, Readonly<Pick<SkillGroupDraft, 'domain' | 'usage'>>>
> = {
  interface: {
    domain: { fr: 'Interfaces web', en: 'Web interfaces' },
    usage: {
      fr: 'Je conçois et je développe les écrans\u00a0: tableaux de bord, formulaires, pages publiques.',
      en: 'I design and build the screens: dashboards, forms, public pages.',
    },
  },
  mobile: {
    domain: { fr: 'Applications mobiles', en: 'Mobile apps' },
    usage: {
      fr: 'Je développe pour Android et iOS à partir d’une seule base de code.',
      en: 'I build for Android and iOS from a single codebase.',
    },
  },
  services: {
    domain: { fr: 'API et bases de données', en: 'APIs and databases' },
    usage: {
      fr: 'J’écris les services derrière l’interface et je modélise leurs données.',
      en: 'I write the services behind the interface and model their data.',
    },
  },
  tools: {
    domain: { fr: 'Tests et outillage', en: 'Testing and tooling' },
    usage: {
      fr: 'J’automatise les tests et la vérification de l’accessibilité dans le navigateur.',
      en: 'I automate tests and accessibility checks in the browser.',
    },
  },
};
