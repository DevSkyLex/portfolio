import {
  PROJECT_ARTICLE_CATEGORY,
  type AdminProject,
} from '@vfortin/content-web-data-access/admin';
import { SKILL_SITE_GROUPS } from '@internal/content-web-feature-admin/lib/constants/skill-site-groups.constants';
import { siteSkillGroups } from '@internal/content-web-feature-admin/lib/utils/site-skill-groups/site-skill-groups.utils';

/** Builds a published project that carries technologies. */
function publication(techs: string[], changes: Partial<AdminProject> = {}): AdminProject {
  return {
    id: techs.join('-'),
    slug: techs.join('-'),
    status: 'published',
    version: 1,
    position: 0,
    title: { fr: 'Atlas' },
    summary: { fr: 'Résumé' },
    lead: { fr: '' },
    period: { start: { year: 2026, month: null }, end: null },
    client: { fr: '' },
    role: { fr: '' },
    place: { fr: '' },
    siteUrl: null,
    techs,
    featured: false,
    article: { fr: { type: 'doc', content: [] }, en: null },
    cover: null,
    seo: { title: {}, description: {}, keywords: { fr: [], en: [] } },
    media: [],
    missing: [],
    ...changes,
  };
}

/** Technologies of each group. */
function techs(publications: readonly AdminProject[]): string[][] {
  return siteSkillGroups(publications).map((group): string[] => group.techs);
}

describe('siteSkillGroups', (): void => {
  it('returns the groups of the site as new groups, with their texts in both languages', (): void => {
    expect(siteSkillGroups([publication(['angular', 'nestjs', 'flutter', 'docker'])])).toEqual([
      { id: '', ...SKILL_SITE_GROUPS['interface'], techs: ['angular'] },
      { id: '', ...SKILL_SITE_GROUPS['mobile'], techs: ['flutter'] },
      { id: '', ...SKILL_SITE_GROUPS['services'], techs: ['nestjs'] },
      { id: '', ...SKILL_SITE_GROUPS['tools'], techs: ['docker'] },
    ]);
  });

  it('reads the tags of a project before its technologies, as the site does', (): void => {
    expect(
      techs([
        publication(['angular'], {
          taxonomy: {
            category: PROJECT_ARTICLE_CATEGORY,
            tags: [{ key: 'tailwindcss', label: { fr: 'Tailwind CSS' } }],
          },
        }),
      ]),
    ).toEqual([['tailwindcss', 'angular']]);
  });

  it('reads what the site shows among its projects only', (): void => {
    const elsewhere: AdminProject['taxonomy'] = {
      category: { key: 'notes', label: { fr: 'Notes' } },
      tags: [],
    };
    expect(
      techs([
        publication(['react'], { status: 'draft' }),
        publication(['vue'], { kind: 'article' }),
        publication(['svelte'], { taxonomy: elsewhere }),
        publication(['angular'], { kind: 'project' }),
        publication(['typescript'], {
          kind: 'article',
          taxonomy: { category: PROJECT_ARTICLE_CATEGORY, tags: [] },
        }),
      ]),
    ).toEqual([['angular', 'typescript']]);
  });

  it('returns nothing without a published project', (): void => {
    expect(siteSkillGroups([])).toEqual([]);
    expect(siteSkillGroups([publication([])])).toEqual([]);
  });
});
