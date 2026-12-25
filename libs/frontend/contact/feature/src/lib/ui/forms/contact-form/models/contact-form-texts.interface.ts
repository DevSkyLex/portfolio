/**
 * Interface ContactFormTexts
 * @interface ContactFormTexts
 *
 * @description
 * Texts that the owner gave to the form (D61); a `null` one leaves the text of the site.
 */
export interface ContactFormTexts {
  // #region Properties
  /** Label of the button that sends the message. */
  readonly send: string | null;

  /** Subject `job`. */
  readonly subjectJob: string | null;

  /** Subject `project`. */
  readonly subjectProject: string | null;

  /** Subject `other`. */
  readonly subjectOther: string | null;
  // #endregion
}
