/**
 * Interface SectionLink
 * @interface SectionLink
 *
 * @description
 * Section of a long form, as an entry of its in-page navigation (`content-section-nav`).
 */
export interface SectionLink {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Id of the section heading, which takes the scroll and the focus: it needs `tabindex="-1"` and a
   * `scroll-mt-*` that clears the sticky page header.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property title
   * @readonly
   *
   * @description
   * Text of the heading and of its link.
   *
   * @type {string}
   */
  readonly title: string;
  // #endregion
}
