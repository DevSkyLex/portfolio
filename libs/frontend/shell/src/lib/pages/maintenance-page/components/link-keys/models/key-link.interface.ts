/**
 * Interface KeyLink
 *
 * @description
 * What a key needs of a public link of the profile.
 */
export interface KeyLink {
  /** Kind of the link, which names its icon. */
  readonly kind: string;
  readonly href: string;
  readonly label: string;
}
