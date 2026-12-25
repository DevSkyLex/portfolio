import type { ARCHITECTURE_LIMITS as CONTRACT_LIMITS } from '@vfortin/content-contracts';

/**
 * Constant ARCHITECTURE_LIMITS
 *
 * @description
 * Browser copy of the contract's limits of an architecture diagram. The browser imports no value from the
 * contracts (D10); the type fails the build when a number differs.
 *
 * @type {typeof CONTRACT_LIMITS}
 */
export const ARCHITECTURE_LIMITS: typeof CONTRACT_LIMITS = {
  source: 10_000,
  nodes: 40,
  links: 60,
  depth: 3,
  label: 40,
  note: 40,
  linkLabel: 30,
  description: 300,
  icon: 80,
  errors: 20,
};
