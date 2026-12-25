import type { AdminSkillsDto } from '@vfortin/content-contracts';
import { toAdminSkills } from '@internal/content-web-data-access/lib/admin/adapters/admin-skills/admin-skills.adapter';
import type { SkillsDraft } from '@internal/content-web-data-access/lib/admin/models/skills-draft/skills-draft.interface';
import {
  emptySkillGroupDraft,
  toSkillsDraft,
  toSkillsRequest,
} from '@internal/content-web-data-access/lib/admin/utils/skills-draft/skills-draft.utils';

/**
 * Constant DTO
 *
 * @description
 * List of one group.
 *
 * @type {AdminSkillsDto}
 */
const DTO: AdminSkillsDto = {
  groups: [
    {
      id: 'tools',
      domain: { fr: 'Outils', en: 'Tools' },
      usage: { fr: 'Maquettes.', en: 'Mockups.' },
      techs: ['figma'],
    },
  ],
  version: 4,
};

describe('toSkillsDraft and toSkillsRequest', (): void => {
  it('give unchanged groups back', (): void => {
    expect(toSkillsRequest(toSkillsDraft(toAdminSkills(DTO)))).toEqual({ groups: DTO.groups });
  });

  it('send a new group without identifier, trimmed', (): void => {
    const draft: SkillsDraft = {
      groups: [
        {
          ...emptySkillGroupDraft(),
          domain: { fr: ' Données ', en: 'Data ' },
          usage: { fr: 'Petites API.', en: 'Small APIs.' },
          techs: [' nodejs ', ''],
        },
      ],
    };
    expect(toSkillsRequest(draft)).toEqual({
      groups: [
        {
          domain: { fr: 'Données', en: 'Data' },
          usage: { fr: 'Petites API.', en: 'Small APIs.' },
          techs: ['nodejs'],
        },
      ],
    });
  });
});
