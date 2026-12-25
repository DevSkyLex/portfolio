/** Letters of the action that the header of a phone holds beside the logo and the button of the menu. */
const PHONE_LETTERS: number = 12;

/**
 * Function leavesPhoneHeader
 *
 * @description
 * Tells whether the action that leads to the contact is too long for the header of a phone. The first screen then
 * carries it: one of the two always shows it without a scroll.
 *
 * @param {string} label - Label of the action.
 *
 * @returns {boolean} `true` when the header leaves it to the first screen.
 */
export const leavesPhoneHeader = (label: string): boolean => label.length > PHONE_LETTERS;
