import type {
  SkillGroupList,
  SkillGroupRepository,
} from '@internal/content-application/lib/ports/content/content.ports';

/**
 * Class GetAdminSkills
 * @class GetAdminSkills
 *
 * @description
 * Loads the skill groups for the administration.
 */
export class GetAdminSkills {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Receives the skill group repository.
   *
   * @param {SkillGroupRepository} skills - Skill groups.
   */
  public constructor(private readonly skills: SkillGroupRepository) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Returns the groups in their order with the version a revision must quote.
   *
   * @returns {Promise<SkillGroupList>} Groups and list version.
   */
  public execute(): Promise<SkillGroupList> {
    return this.skills.load();
  }
  // #endregion
}
