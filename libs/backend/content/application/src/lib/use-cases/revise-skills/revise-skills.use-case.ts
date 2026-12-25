import { reviseSkillGroups, type SkillGroup, type SkillGroupDraft } from '@vfortin/content-domain';
import type {
  Clock,
  IdGenerator,
  SkillGroupList,
  SkillsRepositories,
  SkillsUnitOfWork,
} from '@internal/content-application/lib/ports/content/content.ports';

/**
 * Interface SkillsChangeResult
 * @interface SkillsChangeResult
 *
 * @description
 * Revised skill groups with the content revision that publishes them.
 */
export interface SkillsChangeResult extends SkillGroupList {
  // #region Properties
  /**
   * Property revision
   * @readonly
   *
   * @description
   * Public content revision requested by the change.
   */
  readonly revision: number;
  // #endregion
}

/**
 * Class ReviseSkills
 * @class ReviseSkills
 *
 * @description
 * Replaces the whole list of skill groups with optimistic locking and advances the content revision
 * in the same unit of work.
 */
export class ReviseSkills {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Wires the transaction boundary, the request clock and the identifiers of new groups.
   *
   * @param {SkillsUnitOfWork} unitOfWork - Atomic skill and revision writes.
   * @param {Clock} clock - Rebuild request time.
   * @param {IdGenerator} ids - Identifiers of new groups.
   */
  public constructor(
    private readonly unitOfWork: SkillsUnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Replaces the list if it still has `expectedVersion`; an empty one lets the site show the columns
   * drawn from the projects.
   *
   * @param {number} expectedVersion - List version read by the client (`If-Match`).
   * @param {readonly SkillGroupDraft[]} drafts - Wanted groups in their order.
   * @throws {InvalidValueError} When a group breaks a limit.
   * @throws {VersionMismatchError} When the list changed since it was read.
   * @returns {Promise<SkillsChangeResult>} Revised groups, new version and queued revision.
   */
  public execute(
    expectedVersion: number,
    drafts: readonly SkillGroupDraft[],
  ): Promise<SkillsChangeResult> {
    return this.unitOfWork.run(
      async ({ skills, buildRequests }: SkillsRepositories): Promise<SkillsChangeResult> => {
        const groups: SkillGroup[] = reviseSkillGroups(
          (await skills.load()).groups,
          drafts,
          (): string => this.ids.next(),
        );
        return {
          groups,
          version: await skills.replace(groups, expectedVersion),
          revision: await buildRequests.request(this.clock.now()),
        };
      },
    );
  }
  // #endregion
}
