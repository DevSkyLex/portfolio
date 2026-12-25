/**
 * Interface AdminReply
 * @interface AdminReply
 *
 * @description
 * Reply shown under its message, with the state of its delivery.
 */
export interface AdminReply {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Reply identifier.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Sent subject.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property body
   * @readonly
   *
   * @description
   * Sent plain text.
   *
   * @type {string}
   */
  readonly body: string;

  /**
   * Property createdAt
   * @readonly
   *
   * @description
   * ISO time at which the owner wrote it.
   *
   * @type {string}
   */
  readonly createdAt: string;

  /**
   * Property status
   * @readonly
   *
   * @description
   * Waiting for the worker, accepted by the transport, or failed until it is sent again.
   *
   * @type {'queued' | 'sent' | 'failed'}
   */
  readonly status: 'queued' | 'sent' | 'failed';

  /**
   * Property sentAt
   * @readonly
   *
   * @description
   * ISO time of the delivery.
   *
   * @type {string | null}
   */
  readonly sentAt: string | null;

  /**
   * Property failure
   * @readonly
   *
   * @description
   * Last failure; after `uncertain`, sending again may deliver the text twice.
   *
   * @type {'unreachable' | 'rejected' | 'quota' | 'uncertain' | null}
   */
  readonly failure: 'unreachable' | 'rejected' | 'quota' | 'uncertain' | null;
  // #endregion
}
