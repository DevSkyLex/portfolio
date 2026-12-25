import type { ArchitectureErrorDto } from '@vfortin/content-contracts';

/**
 * Type ArchitectureError
 * @type ArchitectureError
 *
 * @description
 * Error of a diagram source as the API answers it: its 1-based line, its code and what the code tells of
 * (`name`, `value`, `max`). Type-only, from the contract (D10).
 */
export type ArchitectureError = ArchitectureErrorDto;
