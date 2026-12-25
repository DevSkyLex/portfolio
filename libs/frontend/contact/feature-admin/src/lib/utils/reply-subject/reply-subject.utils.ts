/**
 * Function replySubject
 *
 * @description
 * Subject a reply starts with, as the shipped templates write it: `Re:` in the form that mail programs know.
 *
 * @param {string} subject - Subject of the message, in its language.
 *
 * @returns {string} Subject of the reply.
 */
export function replySubject(subject: string): string {
  return `Re: ${subject}`;
}

/**
 * Function keepsSubject
 *
 * @description
 * Whether a reply keeps the subject of the message, `Re:` apart: the conversation then does not repeat it.
 *
 * @param {string} reply - Subject of the reply.
 * @param {string} subject - Subject of the message.
 *
 * @returns {boolean} `true` for the same subject.
 */
export function keepsSubject(reply: string, subject: string): boolean {
  const bare = (value: string): string => value.replace(/^(?:\s*re\s*:)+/i, '').trim();
  return bare(reply) === bare(subject);
}
