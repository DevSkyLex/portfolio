import type { ReplyFormValues } from '@internal/contact-web-feature-admin/lib/ui/forms/reply-form/models/reply-form-values.model';

/**
 * Interface KeptReply
 * @interface KeptReply
 *
 * @description
 * Reply being written to a message, kept while another one is read.
 */
export interface KeptReply {
  // #region Properties
  /**
   * Property to
   * @readonly
   *
   * @description
   * Name of the visitor, for the question asked before leaving the page.
   *
   * @type {string}
   */
  readonly to: string;

  /**
   * Property start
   * @readonly
   *
   * @description
   * Subject the reply started with, which is nobody's typing; empty until the message is known in full.
   *
   * @type {string}
   */
  readonly start: string;

  /**
   * Property values
   * @readonly
   *
   * @description
   * Text as it stands.
   *
   * @type {ReplyFormValues}
   */
  readonly values: ReplyFormValues;
  // #endregion
}
