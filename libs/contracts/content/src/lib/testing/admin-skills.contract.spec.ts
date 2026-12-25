import {
  AdminSkillsDtoSchema,
  SKILL_GROUP_LIMITS,
  SkillsRequestSchema,
} from '@internal/content-contracts/lib/admin-skills.contract';
import skills from '@internal/content-contracts/lib/testing/admin-skills.fixture.json';

/**
 * Constant group
 *
 * @description
 * First group of the fixture without its identifier, as a new one is sent.
 */
const group: Omit<(typeof skills.groups)[number], 'id'> = {
  domain: { fr: 'Interfaces', en: 'Interfaces' },
  usage: { fr: 'Prototypes.', en: 'Prototypes.' },
  techs: ['vue'],
};

/**
 * Function paths
 *
 * @description
 * Paths refused by the request schema.
 *
 * @param {readonly unknown[]} groups - Groups of the request.
 * @returns {string[]} Dotted paths, empty when the request is valid.
 */
function paths(groups: readonly unknown[]): string[] {
  return (
    SkillsRequestSchema.safeParse({ groups }).error?.issues.map((issue): string =>
      issue.path.join('.'),
    ) ?? []
  );
}

describe('AdminSkillsDtoSchema', (): void => {
  it('accepts the fixture shared by the service and the admin screen', (): void => {
    expect(AdminSkillsDtoSchema.parse(skills)).toEqual(skills);
  });

  it('requires an identifier per stored group and a version from 1', (): void => {
    expect(AdminSkillsDtoSchema.safeParse({ ...skills, groups: [group] }).success).toBe(false);
    expect(AdminSkillsDtoSchema.safeParse({ ...skills, version: 0 }).success).toBe(false);
  });
});

describe('SkillsRequestSchema', (): void => {
  it('accepts an empty list, a new group and the exact bounds', (): void => {
    expect(paths([])).toEqual([]);
    expect(paths([group, { ...group, id: 'tools' }])).toEqual([]);
    const full: unknown = {
      domain: { fr: 'x'.repeat(SKILL_GROUP_LIMITS.domain), en: 'y' },
      usage: { fr: 'x'.repeat(SKILL_GROUP_LIMITS.usage), en: 'y' },
      techs: Array.from({ length: SKILL_GROUP_LIMITS.techs }, (_, i): string => `t${i}`),
    };
    expect(paths(Array.from({ length: SKILL_GROUP_LIMITS.groups }, (): unknown => full))).toEqual(
      [],
    );
  });

  it.each([
    ['a seventh group', Array.from({ length: 7 }, () => group), 'groups'],
    [
      'a repeated group',
      [
        { ...group, id: 'a' },
        { ...group, id: 'a' },
      ],
      'groups',
    ],
    ['a name without English', [{ ...group, domain: { fr: 'Outils' } }], 'groups.0.domain.en'],
    [
      'a name over 40 characters',
      [{ ...group, domain: { fr: 'x'.repeat(41), en: 'y' } }],
      'groups.0.domain.fr',
    ],
    ['a group without technology', [{ ...group, techs: [] }], 'groups.0.techs'],
    ['a repeated technology', [{ ...group, techs: ['vue', 'vue'] }], 'groups.0.techs'],
    ['a malformed technology', [{ ...group, techs: ['Vue.js'] }], 'groups.0.techs.0'],
  ])('refuses %s at its path', (_label, groups, path): void => {
    expect(paths(groups)).toEqual([path]);
  });
});
