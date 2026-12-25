/**
 * Interface AccessibilitySettings
 * @interface AccessibilitySettings
 *
 * @description
 * What the reader changed in the presentation of the site. A missing setting is the one of the design, or of the device.
 */
export interface AccessibilitySettings {
  // #region Properties
  /** Nothing plays by itself, slides or grows. */
  readonly motion?: 'less' | undefined;

  /** Size of the text, in percent of the one that the browser asks for. */
  readonly text?: '125' | '150' | undefined;

  /** More room between letters, words and lines. */
  readonly spacing?: 'wide' | undefined;

  /** A font with wide letters that differ clearly. */
  readonly font?: 'legible' | undefined;

  /** Darker greys, or lighter ones, and visible borders. */
  readonly contrast?: 'more' | undefined;

  /** A line under every link. */
  readonly links?: 'underlined' | undefined;

  /** A thick ring around the control that has the focus. */
  readonly focus?: 'strong' | undefined;
  // #endregion
}
