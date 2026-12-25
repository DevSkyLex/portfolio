import { InvalidValueError } from '@internal/content-domain/lib/errors/domain-error';
import type { SkillGroup } from '@internal/content-domain/lib/profile/profile';
import {
  reviseSkillGroups,
  type SkillGroupDraft,
} from '@internal/content-domain/lib/skills/skill-groups';
import { LocalizedText } from '@internal/content-domain/lib/values/localized-text/localized-text';

/**
 * Constant STORED
 *
 * @description
 * Two stored groups; the first one names the language of a technology.
 */
const STORED: readonly SkillGroup[] = [
  {
    id: 'front-end',
    domain: LocalizedText.of('domain', { fr: 'Interfaces', en: 'Interfaces' }),
    usage: LocalizedText.of('usage', { fr: 'Prototypes.', en: 'Prototypes.' }),
    techs: [
      { key: 'angular', language: 'TypeScript' },
      { key: 'css', language: null },
    ],
    position: 0,
  },
  {
    id: 'tools',
    domain: LocalizedText.of('domain', { fr: 'Outils' }),
    usage: LocalizedText.of('usage', { fr: 'Maquettes.' }),
    techs: [{ key: 'git', language: null }],
    position: 1,
  },
];

/**
 * Function group
 *
 * @description
 * Valid draft with some fields replaced.
 *
 * @param {Partial<SkillGroupDraft>} override - Replaced fields.
 * @returns {SkillGroupDraft} Draft.
 */
function group(override: Partial<SkillGroupDraft> = {}): SkillGroupDraft {
  return {
    domain: { fr: ' Données ', en: ' Data ' },
    usage: { fr: 'Petites API.', en: 'Small APIs.' },
    techs: ['nodejs'],
    ...override,
  };
}

/**
 * Function revise
 *
 * @description
 * Revises the stored groups with numbered new identifiers.
 *
 * @param {readonly SkillGroupDraft[]} drafts - Wanted groups.
 * @returns {SkillGroup[]} Revised groups.
 */
function revise(drafts: readonly SkillGroupDraft[]): SkillGroup[] {
  let next: number = 0;
  return reviseSkillGroups(STORED, drafts, (): string => `new-${++next}`);
}

describe('reviseSkillGroups', (): void => {
  it('keeps the known identifiers, names the new groups and follows the wanted order', (): void => {
    const groups: SkillGroup[] = revise([
      group(),
      group({ id: 'tools' }),
      group({ id: 'gone-meanwhile' }),
    ]);
    expect(groups.map(({ id, position }: SkillGroup): string => `${id}:${position}`)).toEqual([
      'new-1:0',
      'tools:1',
      'new-2:2',
    ]);
    expect(groups[0]?.domain.toProps()).toEqual({ fr: 'Données', en: 'Data' });
  });

  it('keeps the language of a stored technology, also in another group', (): void => {
    const groups: SkillGroup[] = revise([
      group({ id: 'front-end', techs: ['svelte', 'angular'] }),
      group({ id: 'tools', techs: ['angular'] }),
    ]);
    expect(groups[0]?.techs).toEqual([
      { key: 'svelte', language: null },
      { key: 'angular', language: 'TypeScript' },
    ]);
    expect(groups[1]?.techs).toEqual([{ key: 'angular', language: 'TypeScript' }]);
  });

  it('accepts an empty list', (): void => {
    expect(revise([])).toEqual([]);
  });

  it.each([
    ['a seventh group', Array.from({ length: 7 }, (): SkillGroupDraft => group()), 'groups'],
    ['a repeated group', [group({ id: 'tools' }), group({ id: 'tools' })], 'groups.1.id'],
    ['a group without technology', [group({ techs: [] })], 'groups.0.techs'],
    ['a repeated technology', [group({ techs: ['git', 'git'] })], 'groups.0.techs'],
    [
      'nine technologies',
      [group({ techs: Array.from({ length: 9 }, (_: unknown, i: number): string => `t${i}`) })],
      'groups.0.techs',
    ],
    [
      'a name over 40 characters',
      [group(), group({ domain: { fr: 'x'.repeat(41), en: 'Data' } })],
      'groups.1.domain.fr',
    ],
    ['a usage in one language', [group({ usage: { fr: 'API.', en: '' } })], 'groups.0.usage.en'],
  ])(
    'refuses %s under its contract path',
    (_label: string, drafts: readonly SkillGroupDraft[], field: string): void => {
      let refusal: unknown;
      try {
        revise(drafts);
      } catch (error) {
        refusal = error;
      }
      expect(refusal).toBeInstanceOf(InvalidValueError);
      expect((refusal as InvalidValueError).details).toEqual([field]);
    },
  );
});
