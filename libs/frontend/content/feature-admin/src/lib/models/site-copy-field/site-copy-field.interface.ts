import type { SiteCopyKey } from '@vfortin/content-web-data-access/admin';

/**
 * Interface SiteCopyField
 * @interface SiteCopyField
 *
 * @description
 * One replaceable text of the site, as the « Site » form shows it.
 */
export interface SiteCopyField {
  // #region Properties
  /**
   * Property key
   * @readonly
   *
   * @description
   * Name of the text in the settings.
   *
   * @type {SiteCopyKey}
   */
  readonly key: SiteCopyKey;

  /**
   * Property label
   * @readonly
   *
   * @description
   * Label of the field.
   *
   * @type {string}
   */
  readonly label: string;

  /**
   * Property hint
   * @readonly
   *
   * @description
   * What the site does with the text, where its label does not say it.
   *
   * @type {string | null}
   */
  readonly hint: string | null;

  /**
   * Property multiline
   * @readonly
   *
   * @description
   * Whether the text usually takes more than one line.
   *
   * @type {boolean}
   */
  readonly multiline: boolean;
  // #endregion
}
