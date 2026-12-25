import {
  PROJECT_ARTICLE_CATEGORY,
  type AdminProject,
  type SkillGroupDraft,
  type ProjectSummary,
  type SkillColumn,
} from '@vfortin/content-web-data-access/admin';
import { technologyRows } from '@vfortin/content-web-ui';
import { SKILL_SITE_GROUPS } from '@internal/content-web-feature-admin/lib/constants/skill-site-groups.constants';

/**
 * Function shownAsProject
 *
 * @description
 * Whether the site shows a publication among its projects: it is published, in their category; a project without a
 * category belongs to it, an article without one does not.
 *
 * @param {AdminProject} publication - Publication of the administration.
 *
 * @returns {boolean} Whether it counts.
 */
function shownAsProject(publication: AdminProject): boolean {
  const own: string | null = publication.kind === 'article' ? null : PROJECT_ARTICLE_CATEGORY.key;
  return (
    publication.status === 'published' &&
    (publication.taxonomy?.category?.key ?? own) === PROJECT_ARTICLE_CATEGORY.key
  );
}

/**
 * Function publicSummary
 *
 * @description
 * A publication as the public code reads it, with its French texts.
 *
 * @param {AdminProject} publication - Publication of the administration.
 *
 * @returns {ProjectSummary} Its public summary.
 */
function publicSummary(publication: AdminProject): ProjectSummary {
  return {
    slug: publication.slug,
    title: publication.title.fr,
    summary: publication.summary.fr,
    periodLabel: '',
    techs: publication.techs,
    taxonomy: {
      category: {
        key: PROJECT_ARTICLE_CATEGORY.key,
        label: PROJECT_ARTICLE_CATEGORY.label.fr,
      },
      tags: (publication.taxonomy?.tags ?? []).map(
        ({ key, label }): { key: string; label: string } => ({ key, label: label.fr }),
      ),
    },
    featured: publication.featured,
    cover: null,
  };
}

/**
 * Function siteSkillGroups
 *
 * @description
 * Groups that the site shows while the owner stores none, as new groups of the form. The rule stays the one of the site
 * (`technologyRows`), read on the publications of the administration.
 *
 * @param {readonly AdminProject[]} publications - Publications in the order of the site, drafts included.
 *
 * @returns {SkillGroupDraft[]} Groups, none when no published project has a technology.
 */
export function siteSkillGroups(publications: readonly AdminProject[]): SkillGroupDraft[] {
  return technologyRows(publications.filter(shownAsProject).map(publicSummary)).flatMap(
    ({ id, techs }: SkillColumn): SkillGroupDraft[] => {
      const texts: Readonly<Pick<SkillGroupDraft, 'domain' | 'usage'>> | undefined =
        SKILL_SITE_GROUPS[id];
      return texts
        ? [
            {
              id: '',
              domain: { ...texts.domain },
              usage: { ...texts.usage },
              techs: techs.map(({ key }): string => key),
            },
          ]
        : [];
    },
  );
}
