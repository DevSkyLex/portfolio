import { InjectionToken } from '@angular/core';

/**
 * Constant STRAIGHTENED
 * @readonly
 *
 * @description
 * Pictures that have come into the window since the site was opened, by page and name: they stay flat when the reader comes
 * back to their page, as the tiles stay open (D59).
 *
 * @type {InjectionToken<Set<string>>}
 */
export const STRAIGHTENED: InjectionToken<Set<string>> = new InjectionToken<Set<string>>(
  'STRAIGHTENED',
  { providedIn: 'root', factory: (): Set<string> => new Set<string>() },
);
