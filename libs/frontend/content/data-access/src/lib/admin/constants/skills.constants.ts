import type { SKILL_GROUP_LIMITS as CONTRACT_LIMITS } from '@vfortin/content-contracts';

/**
 * Constant SKILL_GROUP_LIMITS
 *
 * @description
 * Browser copy of the contract's limits of the skill groups. The browser imports no value from the
 * contracts (D10); the type fails the build when a number differs.
 *
 * @type {typeof CONTRACT_LIMITS}
 */
export const SKILL_GROUP_LIMITS: typeof CONTRACT_LIMITS = {
  groups: 6,
  domain: 40,
  usage: 160,
  techs: 8,
};
