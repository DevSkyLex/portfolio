/**
 * Constant PARAMETERS
 * @readonly
 *
 * @description
 * Start of the bound values in the message of a failed Drizzle query.
 *
 * @type {string}
 */
const PARAMETERS: string = '\nparams: ';

/**
 * Function loggableError
 *
 * @description
 * Gives the stack of an error for the logs. Drizzle writes the values of a failed query in its message, so an
 * insert would log the address and the text of a visitor: they are cut, the query stays.
 * @param {unknown} error - Error to log.
 * @returns {string} Stack or text without the values of a query.
 */
export function loggableError(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const stack: string = error.stack ?? error.message;
  const values: number = error.message.indexOf(PARAMETERS);
  if (values === -1) {
    return stack;
  }
  const message: number = stack.indexOf(error.message);
  const safe: string = `${error.message.slice(0, values)}${PARAMETERS}[redacted]`;
  return message === -1
    ? `${error.name}: ${safe}`
    : stack.slice(0, message) + safe + stack.slice(message + error.message.length);
}
