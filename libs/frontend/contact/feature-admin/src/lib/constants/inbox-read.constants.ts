/**
 * Constant INBOX_READ_DELAY_MS
 *
 * @description
 * Time a received message stays on screen (reading pane or sheet) before the inbox marks it read, in
 * milliseconds. Long enough that moving through the list with J / K or the arrows passes over a
 * message without reading it, short enough that a message actually opened is read at once.
 *
 * @type {number}
 */
export const INBOX_READ_DELAY_MS = 1000 as const;

/**
 * Constant REPLIES_READ_DELAY_MS
 *
 * @description
 * Time a message stays on screen before its replies are asked for, in milliseconds. A key held down passes over a
 * page of messages in a second, more requests than the API takes from one address (20 per second).
 *
 * @type {number}
 */
export const REPLIES_READ_DELAY_MS = 150 as const;
