/**
 * Interface ContactCv
 * @interface ContactCv
 *
 * @description
 * CV of the owner (D62), passed by the shell as the links are.
 */
export interface ContactCv {
  // #region Properties
  /** Address of the file, on this site. */
  readonly href: string;

  /** Text of the button. */
  readonly label: string;

  /** Accessible name of the button: its text, then the format and the size of the file. */
  readonly name: string;
  // #endregion
}
