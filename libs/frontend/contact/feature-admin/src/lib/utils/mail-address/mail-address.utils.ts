/**
 * Function mailAddress
 *
 * @description
 * Address of a mailbox written with or without the name shown before it (`Name <address>`).
 *
 * @param {string} mailbox - Mailbox, as in the mail settings.
 *
 * @returns {string} The address alone.
 */
export function mailAddress(mailbox: string): string {
  return /<([^<>]+)>\s*$/.exec(mailbox)?.[1]?.trim() ?? mailbox.trim();
}
