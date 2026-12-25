import { HttpHeaders } from '@angular/common/http';

/**
 * Function ifMatch
 *
 * @description
 * Builds the optimistic-lock header of a write.
 *
 * @param {number} version - Observed version.
 *
 * @returns {{ headers: HttpHeaders }} Request options.
 */
export function ifMatch(version: number): { headers: HttpHeaders } {
  return { headers: new HttpHeaders({ 'if-match': `"${version}"` }) };
}
