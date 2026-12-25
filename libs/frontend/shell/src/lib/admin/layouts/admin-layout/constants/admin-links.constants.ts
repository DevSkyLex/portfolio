import {
  lucideBriefcase,
  lucideBookOpen,
  lucideConstruction,
  lucideGraduationCap,
  lucideInbox,
  lucideInfo,
  lucideLayers,
  lucideLayoutDashboard,
  lucideLayoutTemplate,
  lucideMail,
  lucideMessageCircleQuestionMark,
  lucideScale,
  lucideShield,
} from '@ng-icons/lucide';
import type { AdminLink } from '@internal/web-shell/lib/admin/layouts/admin-layout/models/admin-link/admin-link.interface';
import type { AdminLinkGroup } from '@internal/web-shell/lib/admin/layouts/admin-layout/models/admin-link/admin-link-group.interface';

/**
 * Constant ADMIN_LINK_GROUPS
 *
 * @description
 * Administration sections of the sidebar, which turns into a top bar below 1024px, by group: the
 * daily pages without a title, then the site's content and its settings.
 *
 * @type {readonly AdminLinkGroup[]}
 */
export const ADMIN_LINK_GROUPS: readonly AdminLinkGroup[] = [
  {
    id: 'main',
    label: null,
    links: [
      {
        path: '/admin/dashboard',
        label: $localize`:@@admin.shell.nav.dashboard:Tableau de bord`,
        icon: lucideLayoutDashboard,
      },
      {
        path: '/admin/messages',
        label: $localize`:@@admin.shell.nav.messages:Messages`,
        icon: lucideInbox,
      },
    ],
  },
  {
    id: 'content',
    label: $localize`:@@admin.shell.nav.group.content:Contenu`,
    links: [
      {
        path: '/admin/articles',
        label: $localize`:@@admin.shell.nav.articles:Articles`,
        icon: lucideBookOpen,
      },
      {
        path: '/admin/skills',
        label: $localize`:@@admin.shell.nav.skills:Ce que je fais`,
        icon: lucideLayers,
      },
      {
        path: '/admin/experiences',
        label: $localize`:@@admin.shell.nav.experiences:Expériences`,
        icon: lucideBriefcase,
      },
      {
        path: '/admin/education',
        label: $localize`:@@admin.shell.nav.education:Formations`,
        icon: lucideGraduationCap,
      },
      {
        path: '/admin/faq',
        label: $localize`:@@admin.shell.nav.faq:FAQ`,
        icon: lucideMessageCircleQuestionMark,
      },
    ],
  },
  {
    id: 'settings',
    label: $localize`:@@admin.shell.nav.group.settings:Réglages`,
    links: [
      {
        path: '/admin/site',
        label: $localize`:@@admin.shell.nav.site:Site`,
        icon: lucideLayoutTemplate,
      },
      {
        path: '/admin/information',
        label: $localize`:@@admin.shell.nav.information:Informations`,
        icon: lucideInfo,
      },
      {
        path: '/admin/mails',
        label: $localize`:@@admin.shell.nav.mails:Mails`,
        icon: lucideMail,
      },
      {
        path: '/admin/legal',
        label: $localize`:@@admin.shell.nav.legal:Légal`,
        icon: lucideScale,
      },
      {
        path: '/admin/maintenance',
        label: $localize`:@@admin.shell.nav.maintenance:Maintenance`,
        icon: lucideConstruction,
      },
      {
        path: '/admin/security',
        label: $localize`:@@admin.shell.nav.security:Sécurité`,
        icon: lucideShield,
      },
    ],
  },
];

/**
 * Constant ADMIN_LINKS
 *
 * @description
 * Every section in the order of its group, for the palette's "Aller à" group.
 *
 * @type {readonly AdminLink[]}
 */
export const ADMIN_LINKS: readonly AdminLink[] = ADMIN_LINK_GROUPS.flatMap(
  (group: AdminLinkGroup): readonly AdminLink[] => group.links,
);

/**
 * Constant ADMIN_MESSAGES_PATH
 *
 * @description
 * Section whose sidebar entry carries the unread message count.
 *
 * @type {string}
 */
export const ADMIN_MESSAGES_PATH = '/admin/messages' as const;
