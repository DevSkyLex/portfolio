import type { FieldTree } from '@angular/forms/signals';
import type { SiteSectionDraft, SiteSectionKey } from '@vfortin/content-web-data-access/admin';

/**
 * Interface SectionRow
 * @interface SectionRow
 *
 * @description
 * Folded row of a section of the home page.
 */
export interface SectionRow {
  // #region Properties
  /**
   * Property key
   * @readonly
   *
   * @description
   * Section.
   *
   * @type {SiteSectionKey}
   */
  readonly key: SiteSectionKey;

  /**
   * Property id
   * @readonly
   *
   * @description
   * Stem of the ids of the row, which follows the section when it moves.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property index
   * @readonly
   *
   * @description
   * Position of the section in the form.
   *
   * @type {number}
   */
  readonly index: number;

  /**
   * Property fields
   * @readonly
   *
   * @description
   * Fields of the section.
   *
   * @type {FieldTree<SiteSectionDraft, string | number, 'writable'>}
   */
  readonly fields: FieldTree<SiteSectionDraft, string | number, 'writable'>;

  /**
   * Property name
   * @readonly
   *
   * @description
   * Title of the section on the site, in the language of the administration.
   *
   * @type {string}
   */
  readonly name: string;

  /**
   * Property summary
   * @readonly
   *
   * @description
   * What the row has to add to the name: the section is hidden, or the menu calls it otherwise.
   *
   * @type {string | null}
   */
  readonly summary: string | null;

  /**
   * Property visible
   * @readonly
   *
   * @description
   * Whether the home page shows the section.
   *
   * @type {boolean}
   */
  readonly visible: boolean;

  /**
   * Property failed
   * @readonly
   *
   * @description
   * Whether one of its texts shows an error.
   *
   * @type {boolean}
   */
  readonly failed: boolean;
  // #endregion
}
