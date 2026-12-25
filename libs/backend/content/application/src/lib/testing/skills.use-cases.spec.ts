import {
  InvalidValueError,
  LocalizedText,
  type SkillGroup,
  type SkillGroupDraft,
} from '@vfortin/content-domain';
import { VersionMismatchError } from '@internal/content-application/lib/errors/application-error';
import {
  FixedClock,
  InMemorySkills,
  SequenceIds,
} from '@internal/content-application/lib/testing/content.fakes';
import { GetAdminSkills } from '@internal/content-application/lib/use-cases/get-admin-skills/get-admin-skills.use-case';
import {
  ReviseSkills,
  type SkillsChangeResult,
} from '@internal/content-application/lib/use-cases/revise-skills/revise-skills.use-case';

/**
 * Constant STORED
 *
 * @description
 * Group present before the tests.
 */
const STORED: SkillGroup = {
  id: 'front-end',
  domain: LocalizedText.of('domain', { fr: 'Interfaces', en: 'Interfaces' }),
  usage: LocalizedText.of('usage', { fr: 'Prototypes.', en: 'Prototypes.' }),
  techs: [{ key: 'angular', language: 'TypeScript' }],
  position: 0,
};

/**
 * Constant DRAFT
 *
 * @description
 * Valid group without identifier.
 */
const DRAFT: SkillGroupDraft = {
  domain: { fr: 'Données', en: 'Data' },
  usage: { fr: 'Petites API.', en: 'Small APIs.' },
  techs: ['nodejs'],
};

/**
 * Function setup
 *
 * @description
 * Use cases over a list of one group at version 3.
 *
 * @returns {{ store: InMemorySkills; revise: ReviseSkills }} Units.
 */
function setup(): { store: InMemorySkills; revise: ReviseSkills } {
  const store: InMemorySkills = new InMemorySkills({ groups: [STORED], version: 3 });
  return {
    store,
    revise: new ReviseSkills(
      store,
      new FixedClock(new Date('2026-12-24T10:00:00Z')),
      new SequenceIds(),
    ),
  };
}

describe('GetAdminSkills', (): void => {
  it('returns the groups with the list version', async (): Promise<void> => {
    await expect(new GetAdminSkills(setup().store.skills).execute()).resolves.toEqual({
      groups: [STORED],
      version: 3,
    });
  });
});

describe('ReviseSkills', (): void => {
  it('replaces the list, keeps a known group and names a new one', async (): Promise<void> => {
    const { store, revise } = setup();
    const result: SkillsChangeResult = await revise.execute(3, [
      DRAFT,
      { ...DRAFT, id: 'front-end', techs: ['angular'] },
    ]);
    expect(result).toMatchObject({ version: 4, revision: 2 });
    expect(result.groups[1]).toMatchObject({
      id: 'front-end',
      position: 1,
      techs: [{ key: 'angular', language: 'TypeScript' }],
    });
    expect(result.groups[0]?.id).not.toBe('front-end');
    expect(store.list).toEqual({ groups: result.groups, version: 4 });
    expect(store.requests).toEqual([2]);
  });

  it('accepts an empty list', async (): Promise<void> => {
    const { store, revise } = setup();
    await revise.execute(3, []);
    expect(store.list).toEqual({ groups: [], version: 4 });
  });

  it('refuses a stale version or an invalid group without writing', async (): Promise<void> => {
    const { store, revise } = setup();
    await expect(revise.execute(2, [DRAFT])).rejects.toBeInstanceOf(VersionMismatchError);
    await expect(revise.execute(3, [{ ...DRAFT, techs: [] }])).rejects.toBeInstanceOf(
      InvalidValueError,
    );
    expect(store.list).toEqual({ groups: [STORED], version: 3 });
    expect(store.requests).toEqual([]);
  });
});
